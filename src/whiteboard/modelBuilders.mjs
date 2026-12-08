// Sanering och konstruktion av lappar och sektioner för live-whiteboarden.

import {pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeImageUrl} from '../core/sanitize.mjs';
import {
 BOARD_FONTS,
 CARD_STYLES,
 LIMITS,
 NOTE_KINDS,
 NOTE_SHAPES,
 SECTION_LAYOUTS,
 clampText,
 colorFor,
 isColor,
 isId,
 num,
 safeStr,
 sectionAt
} from './modelState.mjs';

export function sanitizeBoardTable(headers, rows) {
 const normHeaders = Array.isArray(headers) && headers.length > 0 ? headers.slice(0, 12).map(h => clampText(safeStr(h), 120)) : ['Kolumn 1', 'Kolumn 2'];
 const w = normHeaders.length;
 const normRows = Array.isArray(rows)
  ? rows.slice(0, 50).map(r => {
     const arr = Array.isArray(r) ? r : [];
     return Array.from({length: w}, (_, i) => clampText(safeStr(arr[i]), 400));
    })
  : [['', '']];
 return {headers: normHeaders, rows: normRows};
}

export function sanitizeBoardChecklist(items) {
 if (!Array.isArray(items) || items.length === 0) {
  return [{id: `ci_${Date.now().toString(36)}_1`, text: '', done: false, owner: ''}];
 }
 return items.slice(0, 50).map((it, i) => ({
  id: isId(it?.id) ? it.id : `ci_${Date.now().toString(36)}_${i}`,
  text: clampText(safeStr(it?.text), 240),
  done: Boolean(it?.done),
  ...(it?.owner ? {owner: clampText(safeStr(it.owner), 60)} : {})
 }));
}

export function sanitizeLiveRef(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const sourceRoomId = typeof raw.sourceRoomId === 'string' ? raw.sourceRoomId.slice(0, 80) : '';
 const sourcePageId = typeof raw.sourcePageId === 'string' ? raw.sourcePageId.slice(0, 80) : '';
 const sourceEntityId = typeof raw.sourceEntityId === 'string' ? raw.sourceEntityId.slice(0, 80) : '';
 if (!sourceRoomId || (!sourcePageId && !sourceEntityId)) return null;
 return {
  sourceTool: typeof raw.sourceTool === 'string' ? raw.sourceTool.slice(0, 24) : 'notes',
  sourceRoomId,
  sourcePageId,
  sourceBlockId: typeof raw.sourceBlockId === 'string' ? raw.sourceBlockId.slice(0, 80) : '',
  sourceEntityId,
  field: ['title', 'block', 'item', 'slide', 'table', 'checklist', 'entity'].includes(raw.field) ? raw.field : 'block',
  itemIndex: Math.max(0, Math.round(Number(raw.itemIndex) || 0))
 };
}

export function sanitizeShortcut(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const targetTool = typeof raw.targetTool === 'string' ? raw.targetTool.slice(0, 32) : 'notes';
 const targetRoomId = typeof raw.targetRoomId === 'string' ? raw.targetRoomId.slice(0, 80) : '';
 const sliceId = typeof raw.sliceId === 'string' ? raw.sliceId.slice(0, 80) : '';
 const label = clampText(safeStr(raw.label), 120);
 return {targetTool, targetRoomId, sliceId, label};
}

export function sanitizeScreenPin(value) {
 if (!value || typeof value !== 'object') return null;
 return {
  x: Math.round(num(value.x, 24, 0, 8000)),
  y: Math.round(num(value.y, 72, 0, 8000)),
  w: Math.round(num(value.w, 220, 80, LIMITS.size)),
  h: Math.round(num(value.h, 160, 44, LIMITS.size))
 };
}

export function noteFromInput(state, input, actor, at) {
 const kind = NOTE_KINDS.has(input.kind) ? input.kind : 'note';
 const defaultW =
  kind === 'qr'
   ? 210
   : kind === 'table'
     ? 440
     : kind === 'checklist'
       ? 300
       : kind === 'image'
         ? 280
         : kind === 'person' || kind === 'shortcut'
           ? 230
           : kind === 'heading'
             ? 360
             : kind === 'text'
               ? 280
               : kind === 'ticket'
                 ? 220
                 : input.shape === 'cloud'
                   ? 270
                   : input.shape === 'diamond'
                     ? 280
                     : 200;
 const defaultH =
  kind === 'qr'
   ? 250
   : kind === 'table'
     ? 240
     : kind === 'checklist'
       ? 230
       : kind === 'image'
         ? 220
         : kind === 'person' || kind === 'shortcut'
           ? 130
           : kind === 'heading'
             ? 60
             : kind === 'text'
               ? 96
               : kind === 'ticket'
                 ? 140
                 : input.shape === 'cloud'
                   ? 195
                   : input.shape === 'diamond'
                     ? 260
                     : 150;
 const w = num(input.w, defaultW, 80, LIMITS.size);
 const h = num(input.h, defaultH, 44, LIMITS.size);
 const x = num(input.x, 0);
 const y = num(input.y, 0);
 const screenPin = sanitizeScreenPin(input.screenPin);
 const assigned = colorFor(actor.id);
 const defaultColor = kind === 'heading' || kind === 'text' ? '#18181b' : kind === 'qr' ? 'tone:0' : assigned;
 const color = state.settings.colorMode === 'assigned' && actor.role !== 'admin' ? assigned : isColor(input.color) ? input.color.toLowerCase() : defaultColor;
 const tableData = kind === 'table' ? sanitizeBoardTable(input.headers, input.rows) : null;
 const checklistItems = kind === 'checklist' ? sanitizeBoardChecklist(input.items ?? input.checklist) : null;
 const imageUrl = kind === 'image' ? sanitizeImageUrl(input.imageUrl) : '';
 const shortcut = kind === 'shortcut' ? sanitizeShortcut(input.shortcut) : null;
 const summaryText =
  kind === 'table'
   ? (tableData.rows || [])
      .map(r => r.filter(Boolean).join(' · '))
      .filter(Boolean)
      .slice(0, 4)
      .join('\n')
   : kind === 'checklist'
     ? checklistItems
        .map(it => `${it.done ? '✅ ' : '☐ '}${it.text}`)
        .filter(Boolean)
        .slice(0, 5)
        .join('\n')
     : clampText(safeStr(input.text), LIMITS.text);
 return /** @type {import('./modelState.mjs').Note} */ ({
  id: input.id,
  kind,
  title: clampText(safeStr(input.title), 120),
  text: clampText(summaryText, LIMITS.text),
  ...(tableData ? {headers: tableData.headers, rows: tableData.rows} : {}),
  ...(checklistItems ? {items: checklistItems} : {}),
  ...(imageUrl ? {imageUrl} : {}),
  ...(shortcut ? {shortcut} : {}),
  ...(kind === 'qr' && input.qrUrl ? {qrUrl: clampText(safeStr(input.qrUrl), 512)} : {}),
  ...(kind === 'qr' && input.qrCode ? {qrCode: clampText(safeStr(input.qrCode), 64)} : {}),
  ...(screenPin ? {screenPin} : {}),
  ...(kind === 'person'
   ? {
      personName: clampText(safeStr(input.personName || input.title), 120),
      personRole: clampText(safeStr(input.personRole), 120),
      personEmail: clampText(safeStr(input.personEmail), 160)
     }
   : {}),
  color,
  x,
  y,
  w,
  h,
  sectionId: screenPin ? null : sectionAt(state, x + w / 2, y + h / 2, input.tabId || 'tab_main'),
  authorId: actor.id,
  authorName: actor.name,
  coAuthors: [],
  contributorIds: [actor.id],
  createdAt: at,
  updatedAt: at,
  claimedBy: null,
  picks: [],
  points: {},
  reactions: {},
  comments: [],
  pinned: actor.role === 'admin' && input.pinned === true,
  hidden: Boolean(state.settings.ghost),
  cluster: null,
  tags: Array.isArray(input.tags) ? input.tags.slice(0, LIMITS.tags).map(t => clampText(t, 40)) : [],
  font: BOARD_FONTS.has(input.font) ? input.font : null,
  cardStyle: CARD_STYLES.has(input.cardStyle) ? input.cardStyle : 'solid',
  shape: NOTE_SHAPES.has(input.shape) ? input.shape : 'rect',
  collapsed: Boolean(input.collapsed),
  anonymous: Boolean(input.anonymous),
  ...(Number(input.pulseVotes) > 0 ? {pulseVotes: Math.round(Number(input.pulseVotes))} : {}),
  ...(input.budget !== undefined && input.budget !== null && input.budget !== '' && Number.isFinite(Number(input.budget))
   ? {budget: Number(input.budget)}
   : {}),
  ...(input.effort !== undefined && input.effort !== null && input.effort !== '' && Number.isFinite(Number(input.effort))
   ? {effort: Number(input.effort)}
   : {}),
  ...(input.overLimit ? {overLimit: true, limitBadge: clampText(safeStr(input.limitBadge || 'Över gräns'), 48)} : {}),
  ...(isId(input.tabId) && input.tabId !== 'tab_main' ? {tabId: input.tabId} : {}),
  ...(input.liveRef ? {liveRef: sanitizeLiveRef(input.liveRef)} : {}),
  ...(pruneItemMeta(input.meta) ? {meta: pruneItemMeta(input.meta)} : {})
 });
}

export function sectionFromInput(input, existing) {
 const base = existing ?? {
  id: input.id,
  title: 'Sektion',
  hint: '',
  x: 0,
  y: 0,
  w: 600,
  h: 400,
  color: '#f1f3f5',
  pickLimit: null,
  locked: false,
  layout: 'free',
  autoGrow: true
 };
 return {
  ...base,
  title: input.title !== undefined ? clampText(input.title, LIMITS.title) : base.title,
  hint: input.hint !== undefined ? clampText(input.hint, 400) : base.hint,
  x: input.x !== undefined ? num(input.x, base.x) : base.x,
  y: input.y !== undefined ? num(input.y, base.y) : base.y,
  w: input.w !== undefined ? num(input.w, base.w, 120, LIMITS.coord) : base.w,
  h: input.h !== undefined ? num(input.h, base.h, 120, LIMITS.coord) : base.h,
  color: isColor(input.color) ? input.color : base.color,
  pickLimit: input.pickLimit === null ? null : input.pickLimit !== undefined ? num(input.pickLimit, 3, 0, 99) : base.pickLimit,
  locked: input.locked !== undefined ? Boolean(input.locked) : base.locked,
  layout: SECTION_LAYOUTS.has(input.layout) ? input.layout : (base.layout ?? 'free'),
  autoGrow: input.autoGrow !== undefined ? Boolean(input.autoGrow) : Boolean(base.autoGrow),
  stacked: input.stacked !== undefined ? Boolean(input.stacked) : Boolean(base.stacked),
  ...(input.budgetLimit !== undefined
   ? input.budgetLimit !== null && input.budgetLimit !== '' && Number.isFinite(Number(input.budgetLimit))
    ? {budgetLimit: Number(input.budgetLimit)}
    : {}
   : base.budgetLimit !== undefined
     ? {budgetLimit: base.budgetLimit}
     : {}),
  ...(input.overLimit !== undefined
   ? input.overLimit
    ? {overLimit: true, limitBadge: clampText(safeStr(input.limitBadge || 'Över gräns'), 48)}
    : {}
   : base.overLimit
     ? {overLimit: true, limitBadge: clampText(safeStr(base.limitBadge || 'Över gräns'), 48)}
     : {}),
  ...(isId(input.tabId) && input.tabId !== 'tab_main' ? {tabId: input.tabId} : base.tabId ? {tabId: base.tabId} : {})
 };
}

/** Räkna om sektionstillhörighet för alla lappar (efter att en sektion flyttats eller tagits bort). */
export function resection(state) {
 const notes = {};
 for (const n of Object.values(state.notes)) {
  if (n.screenPin) {
   notes[n.id] = n.sectionId ? {...n, sectionId: null} : n;
   continue;
  }
  const sectionId = sectionAt(state, n.x + n.w / 2, n.y + n.h / 2, n.tabId || 'tab_main');
  notes[n.id] = sectionId === n.sectionId ? n : {...n, sectionId};
 }
 return {...state, notes};
}
