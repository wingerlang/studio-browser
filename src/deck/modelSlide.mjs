// Sanering och konstruktion av slides och fria text-/mediablock för Studio | Deck.

import {pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeImageUrl, sanitizeMediaUrl} from '../core/sanitize.mjs';
import {createSourceBinding} from '../protocol/contract.mjs';
import {getHostAdapter} from '../suite/hostAdapter.mjs';
import {sanitizeChartConfig} from './animatedCharts.mjs';
import {sanitizeSlideDataView} from './dataSources.mjs';
import {
 DECK_FREE_BLOCK_KINDS,
 DECK_LAYOUTS,
 DECK_REVEAL_MODES,
 DECK_TRANSITIONS,
 DECK_ZONE_ALIGNS,
 ISO_DATE_RE,
 clampMultiline,
 clampRotation,
 clampText,
 isEmbedRoomId,
 isId
} from './modelState.mjs';

function sanitizeEventItem(raw, fallbackIdx = 0) {
 if (!raw || typeof raw !== 'object') return null;
 const title = clampText(raw.title, 160);
 if (!title) return null;
 return {
  uid: clampText(raw.uid || `manual_${fallbackIdx + 1}`, 120),
  source: ['c3_activity', 'c3_food', 'c3_holiday', 'outlook', 'routine', 'manual'].includes(raw.source) ? raw.source : 'manual',
  date: ISO_DATE_RE.test(String(raw.date || '')) ? raw.date : '',
  time: clampText(raw.time, 24),
  title,
  subtitle: clampText(raw.subtitle, 220),
  location: clampText(raw.location, 120),
  signupDeadline: ISO_DATE_RE.test(String(raw.signupDeadline || '')) ? raw.signupDeadline : '',
  rsvpSummary:
   raw.rsvpSummary && typeof raw.rsvpSummary === 'object'
    ? {
       yes: Math.max(0, Number(raw.rsvpSummary.yes) || 0),
       maybe: Math.max(0, Number(raw.rsvpSummary.maybe) || 0)
      }
    : null,
  url: typeof raw.url === 'string' ? raw.url.slice(0, 300) : '',
  defaultSelected: raw.defaultSelected !== false
 };
}

function sanitizeDataBinding(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const selectedUids = Array.isArray(raw.selectedUids)
  ? raw.selectedUids
     .map(u => clampText(u, 120))
     .filter(Boolean)
     .slice(0, 80)
  : [];
 const customOverrides = {};
 if (raw.customOverrides && typeof raw.customOverrides === 'object') {
  for (const [k, v] of Object.entries(raw.customOverrides)) {
   if (!k || !v || typeof v !== 'object') continue;
   customOverrides[clampText(k, 120)] = {
    note: clampText(v.note, 240),
    titleOverride: clampText(v.titleOverride, 160),
    highlight: Boolean(v.highlight)
   };
  }
 }
 const manualItems = Array.isArray(raw.manualItems)
  ? raw.manualItems
     .map((it, idx) => sanitizeEventItem({...it, source: 'manual'}, idx))
     .filter(Boolean)
     .slice(0, 30)
  : [];
 const cachedItems = Array.isArray(raw.cachedItems)
  ? raw.cachedItems
     .map((it, idx) => sanitizeEventItem(it, idx))
     .filter(Boolean)
     .slice(0, 80)
  : [];
 return {
  source: clampText(raw.source || getHostAdapter().eventsSourceKey || 'upcoming_events', 64) || 'upcoming_events',
  horizonDays: Math.max(7, Math.min(365, Math.round(Number(raw.horizonDays) || 60))),
  includeOutlook: raw.includeOutlook !== false,
  includeRoutines: raw.includeRoutines !== false,
  viewStyle: ['timeline', 'cards', 'list'].includes(raw.viewStyle) ? raw.viewStyle : 'timeline',
  selectedUids,
  customOverrides,
  manualItems,
  routineFooter: clampText(raw.routineFooter, 160),
  promptFooter: clampText(raw.promptFooter, 160),
  lastSyncedAt: clampText(raw.lastSyncedAt, 40),
  cachedItems
 };
}

function sanitizeSpotlight(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const facts = Array.isArray(raw.facts)
  ? raw.facts
     .slice(0, 6)
     .map(f => ({
      label: clampText(f?.label, 40),
      value: clampText(f?.value, 220)
     }))
     .filter(f => f.label || f.value)
  : [];
 return {
  dateBadge: clampText(raw.dateBadge, 80),
  facts,
  qrUrl: typeof raw.qrUrl === 'string' ? raw.qrUrl.slice(0, 400) : '',
  qrLabel: clampText(raw.qrLabel, 80),
  imageUrl: sanitizeImageUrl(raw.imageUrl, {maxLength: 400})
 };
}

function sanitizeQaConfig(raw) {
 if (!raw || typeof raw !== 'object') return null;
 return {
  subprompt: clampText(raw.subprompt, 240),
  showQr: raw.showQr !== false,
  qaSource: raw.qaSource === 'pulse' ? 'pulse' : 'deck-qa',
  pulseRoomId: clampText(raw.pulseRoomId, 80)
 };
}

function sanitizeKpis(raw) {
 if (!Array.isArray(raw)) return [];
 return raw
  .slice(0, 6)
  .map(k => ({
   value: clampText(k?.value, 48),
   label: clampText(k?.label, 80),
   delta: clampText(k?.delta, 48),
   source: clampText(k?.source, 80)
  }))
  .filter(k => k.value || k.label);
}

export function sanitizeOffsets(raw) {
 if (!raw || typeof raw !== 'object') return {};
 const out = {};
 for (const [k, v] of Object.entries(raw)) {
  if (!/^[a-zA-Z0-9_-]{1,24}$/.test(k) || !v || typeof v !== 'object') continue;
  const x = Math.max(-500, Math.min(500, Math.round(Number(v.x) || 0)));
  const y = Math.max(-350, Math.min(350, Math.round(Number(v.y) || 0)));
  if (x !== 0 || y !== 0) out[k] = {x, y};
 }
 return out;
}

function sanitizeBlockSizes(raw) {
 if (!raw || typeof raw !== 'object') return {};
 const out = {};
 for (const [k, v] of Object.entries(raw)) {
  if (!/^[a-zA-Z0-9_-]{1,24}$/.test(k) || !v || typeof v !== 'object') continue;
  const entry = {};
  const wNum = v.w === null || v.w === undefined || v.w === '' ? null : Number(v.w);
  const hNum = v.h === null || v.h === undefined || v.h === '' ? null : Number(v.h);
  const sNum = v.scale === null || v.scale === undefined || v.scale === '' ? null : Number(v.scale);
  if (wNum !== null && Number.isFinite(wNum)) entry.w = Math.max(140, Math.min(1200, Math.round(wNum)));
  if (hNum !== null && Number.isFinite(hNum)) entry.h = Math.max(60, Math.min(800, Math.round(hNum)));
  if (sNum !== null && Number.isFinite(sNum)) entry.scale = Math.max(0.5, Math.min(2.2, Math.round(sNum * 100) / 100));
  if (Object.keys(entry).length > 0) out[k] = entry;
 }
 return out;
}

function sanitizeBlockEffects(raw) {
 if (!raw || typeof raw !== 'object') return {};
 const out = {};
 for (const [k, v] of Object.entries(raw)) {
  if (/^[a-zA-Z0-9_:-]{1,32}$/.test(k) && DECK_REVEAL_MODES.includes(v)) {
   out[k] = v;
  }
 }
 return out;
}

function sanitizeStageSize(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const w = Number(raw.w);
 const h = Number(raw.h);
 if (!Number.isFinite(w) || !Number.isFinite(h) || w < 480 || h < 300) return null;
 return {w: Math.min(1600, Math.round(w)), h: Math.min(1000, Math.round(h))};
}

function sanitizeLiveRef(raw) {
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
  field: ['title', 'block', 'item', 'slide', 'table', 'checklist', 'entity'].includes(raw.field) ? raw.field : 'slide',
  itemIndex: Math.max(0, Math.round(Number(raw.itemIndex) || 0))
 };
}

const clampFreeBlockZIndex = v => {
 if (v === null || v === undefined || v === '' || typeof v === 'boolean') return undefined;
 const n = Number(v);
 return Number.isFinite(n) ? Math.max(-100, Math.min(999, Math.round(n))) : undefined;
};

const sanitizeBlockColor = v => {
 const s = String(v ?? '').trim();
 if (!s || s.length > 64) return '';
 return /^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|tone:\d{1,2}|rgba?\(\s*\d{1,3}(?:\s*,\s*\d{1,3}){2}(?:\s*,\s*[0-9.]+)?\s*\))$/.test(
  s
 )
  ? s
  : '';
};

const clampOptNum = (v, min, max, decimals = 0) => {
 if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
 const n = Number(v);
 if (!Number.isFinite(n)) return null;
 const clamped = Math.max(min, Math.min(max, n));
 if (decimals <= 0) return Math.round(clamped);
 const factor = 10 ** decimals;
 return Math.round(clamped * factor) / factor;
};

export function sanitizeFreeBlock(raw = {}, fallbackId = 'fb_1') {
 const wPct = clampOptNum(raw?.wPct, 1, 115, 1);
 const hPct = clampOptNum(raw?.hPct, 1, 120, 1);
 const hasPctSize = wPct !== null || hPct !== null;
 const xNum = Number(raw?.x);
 const yNum = Number(raw?.y);
 const x = Number.isFinite(xNum) ? Math.max(hasPctSize ? -15 : 0, Math.min(hasPctSize ? 98 : 92, Math.round(xNum * 10) / 10)) : 10;
 const y = Number.isFinite(yNum) ? Math.max(hasPctSize ? -15 : 0, Math.min(hasPctSize ? 98 : 90, Math.round(yNum * 10) / 10)) : 18;
 const wNum = raw?.w === null || raw?.w === undefined || raw?.w === '' ? null : Number(raw.w);
 const w = wNum !== null && Number.isFinite(wNum) ? Math.max(110, Math.min(900, Math.round(wNum))) : null;
 const hNum = raw?.h === null || raw?.h === undefined || raw?.h === '' ? null : Number(raw.h);
 const h = hNum !== null && Number.isFinite(hNum) ? Math.max(60, Math.min(760, Math.round(hNum))) : null;
 const zIndex = clampFreeBlockZIndex(raw?.zIndex);
 const bg = sanitizeBlockColor(raw?.bg);
 const alt = typeof raw?.alt === 'string' ? clampText(raw.alt, 160) : '';
 const borderColor = sanitizeBlockColor(raw?.borderColor);
 const borderWidth = clampOptNum(raw?.borderWidth, 0, 12, 0);
 const radius = clampOptNum(raw?.radius, 0, 999, 0);
 const padding = clampOptNum(raw?.padding, 0, 48, 0);
 const fontSize = clampOptNum(raw?.fontSize, 8, 120, 1);
 const fontWeight = raw?.fontWeight === 'bold' || raw?.fontWeight === 'normal' ? raw.fontWeight : '';
 const fontStyle = raw?.fontStyle === 'italic' || raw?.fontStyle === 'normal' ? raw.fontStyle : '';
 const objectFit = raw?.objectFit === 'contain' || raw?.objectFit === 'cover' ? raw.objectFit : '';
 const cleanMeta = pruneItemMeta(raw?.meta);
 const mediaUrl = sanitizeMediaUrl(raw?.mediaUrl, {maxLength: 2000});
 const mediaMime = mediaUrl && typeof raw?.mediaMime === 'string' ? clampText(raw.mediaMime, 80) : '';
 const mediaName = mediaUrl && typeof raw?.mediaName === 'string' ? clampText(raw.mediaName, 140) : '';
 return {
  id: isId(raw?.id) ? raw.id : fallbackId,
  kind: DECK_FREE_BLOCK_KINDS.includes(raw?.kind) ? raw.kind : 'text',
  text: clampMultiline(raw?.text ?? '', 1000),
  imageUrl: sanitizeImageUrl(raw?.imageUrl, {maxDataUrlLength: 5_500_000, maxLength: 2000}),
  ...(alt ? {alt} : {}),
  ...(mediaUrl ? {mediaUrl} : {}),
  ...(mediaMime ? {mediaMime} : {}),
  ...(mediaName ? {mediaName} : {}),
  x,
  y,
  w,
  ...(h !== null ? {h} : {}),
  ...(wPct !== null ? {wPct} : {}),
  ...(hPct !== null ? {hPct} : {}),
  ...(zIndex !== undefined ? {zIndex} : {}),
  align: DECK_ZONE_ALIGNS.includes(raw?.align) ? raw.align : 'left',
  color: sanitizeBlockColor(raw?.color),
  ...(bg ? {bg} : {}),
  ...(borderColor ? {borderColor} : {}),
  ...(borderWidth !== null && borderWidth > 0 ? {borderWidth} : {}),
  ...(radius !== null && radius > 0 ? {radius} : {}),
  ...(padding !== null ? {padding} : {}),
  ...(fontSize !== null ? {fontSize} : {}),
  ...(fontWeight ? {fontWeight} : {}),
  ...(fontStyle ? {fontStyle} : {}),
  ...(objectFit ? {objectFit} : {}),
  rotation: clampRotation(raw?.rotation, 0),
  ...(raw?.updatedById ? {updatedById: clampText(raw.updatedById, 80)} : {}),
  ...(raw?.updatedByName ? {updatedByName: clampText(raw.updatedByName, 120)} : {}),
  ...(cleanMeta ? {meta: cleanMeta} : {})
 };
}

function sanitizeFreeBlocks(raw) {
 if (!Array.isArray(raw)) return [];
 return raw.slice(0, 24).map((fb, idx) => sanitizeFreeBlock(fb, `fb_${idx + 1}`));
}

export function makeSlide(raw = {}, fallbackId = 's_1') {
 const layout = DECK_LAYOUTS.includes(raw.layout) ? raw.layout : 'bullets';
 const transition = DECK_TRANSITIONS.includes(raw.transition) ? raw.transition : 'slide';
 const revealMode = DECK_REVEAL_MODES.includes(raw.revealMode) ? raw.revealMode : 'all';
 const includeInToc = raw.includeInToc === true || raw.includeInToc === false ? raw.includeInToc : 'auto';
 const estMins =
  raw.estimatedMinutes !== null && raw.estimatedMinutes !== undefined && raw.estimatedMinutes !== ''
   ? Math.max(0, Math.min(240, Math.round(Number(raw.estimatedMinutes) || 0)))
   : null;
 const rawEmbedRoomId = typeof raw.embedRoomId === 'string' ? raw.embedRoomId.trim() : '';
 const bgColor = sanitizeBlockColor(raw.bgColor);
 const bgImage = sanitizeImageUrl(raw.bgImage, {maxDataUrlLength: 5_500_000, maxLength: 2000});
 const bgTextColor = sanitizeBlockColor(raw.bgTextColor);
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  layout,
  transition,
  revealMode,
  revealStep: Math.max(0, Math.min(30, Math.round(Number(raw.revealStep) || 0))),
  blockEffects: sanitizeBlockEffects(raw.blockEffects),
  stageSize: sanitizeStageSize(raw.stageSize),
  offsets: sanitizeOffsets(raw.offsets),
  sizes: sanitizeBlockSizes(raw.sizes),
  title: clampText(raw.title, 140) || 'Ny slide',
  subtitle: clampText(raw.subtitle, 240),
  body: clampMultiline(raw.body, 2000),
  leftTitle: clampText(raw.leftTitle, 100),
  leftBody: clampMultiline(raw.leftBody, 1000),
  rightTitle: clampText(raw.rightTitle, 100),
  rightBody: clampMultiline(raw.rightBody, 1000),
  quoteAuthor: clampText(raw.quoteAuthor, 100),
  embedTool: ['pulse', 'mindmap', 'whiteboard', 'ark'].includes(raw.embedTool) ? raw.embedTool : 'pulse',
  embedRoomId: isEmbedRoomId(rawEmbedRoomId) ? rawEmbedRoomId : '',
  accent: /^#[0-9a-fA-F]{6}$/.test(String(raw.accent ?? '')) ? raw.accent : '#38bdf8',
  ...(bgColor ? {bgColor} : {}),
  ...(bgImage ? {bgImage} : {}),
  ...(bgTextColor ? {bgTextColor} : {}),
  notes: clampMultiline(raw.notes, 2000),
  includeInToc,
  tocTitle: clampText(raw.tocTitle, 120),
  sectionGroup: clampText(raw.sectionGroup, 80),
  ownerName: clampText(raw.ownerName, 60),
  estimatedMinutes: estMins,
  hidden: Boolean(raw.hidden),
  showTocProgress: Boolean(raw.showTocProgress),
  ...(typeof raw.dataSourceId === 'string' && raw.dataSourceId.trim() ? {dataSourceId: clampText(raw.dataSourceId, 64)} : {}),
  ...(raw.dataView && typeof raw.dataView === 'object' ? {dataView: sanitizeSlideDataView(raw.dataView)} : {}),
  freeBlocks: sanitizeFreeBlocks(raw.freeBlocks),
  ...(raw.dataBinding ? {dataBinding: sanitizeDataBinding(raw.dataBinding)} : layout === 'upcoming' ? {dataBinding: sanitizeDataBinding({})} : {}),
  ...(raw.spotlight ? {spotlight: sanitizeSpotlight(raw.spotlight)} : layout === 'spotlight' ? {spotlight: sanitizeSpotlight({})} : {}),
  ...(raw.qaConfig ? {qaConfig: sanitizeQaConfig(raw.qaConfig)} : layout === 'qa-live' ? {qaConfig: sanitizeQaConfig({})} : {}),
  ...(Array.isArray(raw.kpis) && raw.kpis.length ? {kpis: sanitizeKpis(raw.kpis)} : layout === 'kpi-digest' ? {kpis: []} : {}),
  ...(raw.chart || layout === 'chart' ? {chart: sanitizeChartConfig(raw.chart)} : {}),
  ...(raw.sourceBinding ? {sourceBinding: createSourceBinding(raw.sourceBinding)} : {}),
  ...(raw.liveRef ? {liveRef: sanitizeLiveRef(raw.liveRef)} : {}),
  ...(raw.coreRefNodeId ? {coreRefNodeId: clampText(raw.coreRefNodeId, 80)} : {}),
  ...(raw.interactionMode ? {interactionMode: clampText(raw.interactionMode, 24)} : {}),
  ...(raw.createdBy ? {createdBy: clampText(raw.createdBy, 80)} : {}),
  ...(raw.updatedById ? {updatedById: clampText(raw.updatedById, 80)} : {}),
  ...(raw.updatedByName ? {updatedByName: clampText(raw.updatedByName, 120)} : {}),
  ...(pruneItemMeta(raw.meta) ? {meta: pruneItemMeta(raw.meta)} : {})
 };
}
