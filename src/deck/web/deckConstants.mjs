// Konstanter och rena hjälpfunktioner för Concept | Deck.

import {toolShortName} from '../../suite/tokens.mjs';
import {DECK_CHART_PRESETS} from '../animatedCharts.mjs';

export const EDITABLE_CE_SEL = '[contenteditable="true"], [contenteditable="plaintext-only"]';

export const FREE_BLOCK_KIND_LABELS = {
 heading: 'H1',
 subheading: 'H2',
 text: 'T',
 bullet: '•',
 quote: '”',
 badge: '◆',
 image: '🖼',
 audio: '🔊',
 video: '🎬',
 file: '📎'
};

export const SMART_SLIDE_PRESETS = {
 upcoming: {layout: 'upcoming', title: 'Planerade aktiviteter', subtitle: 'Levande aggregat från C3 & Outlook'},
 toc: {layout: 'toc', title: 'Agenda', subtitle: 'Uppdateras automatiskt'},
 'kpi-digest': {
  layout: 'kpi-digest',
  title: 'Siffror och annat kul',
  kpis: [{value: '304 MSEK', label: 'Omsättning', delta: 'Rekord', source: 'Fredagsmejlet'}],
  body: '- Viktiga höjdpunkter'
 },
 spotlight: {
  layout: 'spotlight',
  title: 'Event-spotlight',
  spotlight: {
   dateBadge: '{{meeting.date}}',
   facts: [
    {label: 'När', value: 'Tid & datum'},
    {label: 'Var', value: '{{office.name}}'}
   ]
  }
 },
 'qa-live': {layout: 'qa-live', title: 'Frågor? Eller har jag missat något?', subtitle: 'Scanna QR-koden eller skicka i Q&A'},
 bullets: {layout: 'bullets', title: 'Ny slide', body: '- Punkt 1\n- Punkt 2'},
 split: {layout: 'split', title: 'Två kolumner', leftTitle: 'Spår A', leftBody: '…', rightTitle: 'Spår B', rightBody: '…'},
 quote: {layout: 'quote', title: 'Citat', body: 'Vad är viktigast härnäst?', quoteAuthor: 'Facilitator'},
 embed: {layout: 'embed', title: 'Live-verktyg', embedTool: 'pulse', embedRoomId: ''},
 'source-view': {layout: 'source-view', title: 'Live Source', subtitle: 'Kopplad vy från Concept | Source'},
 'chart-bar': {
  layout: 'chart',
  title: 'Tillväxt per kvartal',
  subtitle: 'Animerat stapeldiagram',
  chart: {...DECK_CHART_PRESETS.growth, items: DECK_CHART_PRESETS.growth.items.map(it => ({...it}))}
 },
 'chart-line': {
  layout: 'chart',
  title: 'Utveckling över tid',
  subtitle: 'Animerad trendkurva',
  chart: {...DECK_CHART_PRESETS.trend, items: DECK_CHART_PRESETS.trend.items.map(it => ({...it}))}
 },
 'chart-donut': {
  layout: 'chart',
  title: 'Fördelning per område',
  subtitle: 'Animerat ringdiagram',
  chart: {...DECK_CHART_PRESETS.mix, items: DECK_CHART_PRESETS.mix.items.map(it => ({...it}))}
 },
 'chart-radial': {
  layout: 'chart',
  title: 'Måluppfyllelse',
  subtitle: 'Animerade målringar',
  chart: {...DECK_CHART_PRESETS.goals, items: DECK_CHART_PRESETS.goals.items.map(it => ({...it}))}
 },
 title: {layout: 'title', title: 'Ny rubrikslide', subtitle: 'Underrubrik'}
};

export const LAYOUT_LABELS = {
 title: 'Titelsida',
 bullets: 'Punktlista / Text',
 split: 'Två kolumner',
 quote: 'Citat / Highlight',
 embed: 'Inbäddat Concept-rum',
 toc: 'Agenda (Auto-TOC)',
 upcoming: 'Kommande aktiviteter',
 spotlight: 'Event-spotlight',
 'qa-live': 'Frågor? (Live Q&A)',
 'kpi-digest': 'Siffror & KPI-kort',
 'source-view': 'Live Source (Galleri / Kort)',
 chart: 'Animerad graf',
 canvas: 'Fri canvas (PowerPoint)'
};

export const EVENT_SOURCE_LABELS = {
 c3_activity: 'C3',
 c3_food: 'Mat',
 c3_holiday: 'Helgdag',
 outlook: 'Outlook',
 routine: 'Rutin',
 manual: 'Egen'
};

export const TRANSITION_LABELS = {
 slide: 'Glid',
 fade: 'Tona',
 zoom: 'Zoom',
 rotate: 'Rotera 3D',
 pixelate: 'Pixelera',
 flip: 'Vänd 3D',
 none: 'Ingen'
};

export const REVEAL_LABELS = {
 all: 'Visa allt',
 'top-down': 'Uppifrån & ner',
 pop: 'Poppa fram',
 unblur: 'Skärpa (Unblur)',
 'slide-up': 'Glid upp',
 'zoom-in': 'Zooma in',
 typewriter: 'Skriv in'
};

export const FONT_LABELS = {
 consid: 'Consid Sans',
 sans: 'Modern Sans',
 serif: 'Klassisk Serif',
 mono: 'Monospace'
};

export const RX_EMOJIS = ['👏', '🔥', '💡', '❤️', '🚀'];

export const EMBED_TOOL_META = [
 {id: 'pulse', label: 'Pulse', createLabel: '+ Ny Pulse', prefix: 'p', defaultTitle: 'Ny Pulse'},
 {id: 'whiteboard', label: 'Board', createLabel: '+ Ny Board', prefix: 'b', defaultTitle: 'Ny Board'},
 {id: 'mindmap', label: 'Mindmap', createLabel: '+ Ny Mindmap', prefix: 'm', defaultTitle: 'Ny Mindmap'},
 {id: 'ark', label: 'Ark', createLabel: '+ Nytt Ark', prefix: 'a', defaultTitle: 'Nytt Ark'}
];

export const EMBED_TOOL_SET = new Set(EMBED_TOOL_META.map(t => t.id));

export const normalizeEmbedToolId = raw => {
 const s = String(raw ?? '')
  .trim()
  .toLowerCase();
 if (s === 'board' || s === 'wb') return 'whiteboard';
 if (s === 'mm') return 'mindmap';
 return EMBED_TOOL_SET.has(s) ? s : '';
};

export const STRUCTURED_CLIP_KINDS = new Set([
 'canvas-group',
 'deck-block',
 'deck-slide',
 'board-item',
 'note-card',
 'note-cards',
 'note-block',
 'note-blocks',
 'mindmap-nodes',
 'image'
]);

/**
 * Samlar och filtrerar inbäddningsbara rum från Graph-katalogen och öppna Space-flikar.
 */
export function collectEmbedRoomCandidates({catalogLinks = [], liveDocs = [], currentRoomId = '', query = '', toolFilter = 'all'} = {}) {
 const byId = new Map();
 const addEntry = (raw, isLiveTab) => {
  const id = String(raw?.roomId || raw?.uuid || raw?.id || '').trim();
  if (!id || id === currentRoomId) return;
  const tool = normalizeEmbedToolId(raw?.tool);
  if (!tool) return;
  const prev = byId.get(id);
  const toolLabel = toolShortName(tool) || tool;
  const title = String(raw?.title || prev?.title || toolLabel).trim() || toolLabel;
  const live = Boolean(isLiveTab || raw?.live || prev?.live);
  byId.set(id, {id, tool, toolLabel, title, url: String(raw?.url || prev?.url || '').trim(), live});
 };
 for (const r of Array.isArray(catalogLinks) ? catalogLinks : []) addEntry(r, false);
 for (const d of Array.isArray(liveDocs) ? liveDocs : []) addEntry(d, true);

 const normFilter = toolFilter && toolFilter !== 'all' ? normalizeEmbedToolId(toolFilter) : 'all';
 const q = String(query ?? '')
  .trim()
  .toLowerCase();
 return [...byId.values()]
  .filter(entry => normFilter === 'all' || entry.tool === normFilter)
  .filter(entry => {
   if (!q) return true;
   return entry.title.toLowerCase().includes(q) || entry.id.toLowerCase().includes(q) || entry.toolLabel.toLowerCase().includes(q);
  })
  .sort((a, b) => {
   if (a.live !== b.live) return a.live ? -1 : 1;
   return a.title.localeCompare(b.title, 'sv');
  });
}

/**
 * Beräknar atomär `slide.moveBlocks`-operation vid piltangents-nudge av markerade block.
 * @param {{ slide?: Record<string, unknown> | null, selectedBlockIds?: Set<string> | null, key?: string, stepPx?: number, slideRect?: DOMRect | { width?: number, height?: number } | null }} [opts]
 */
export function computeNudgeMoveBlocksOp({slide = null, selectedBlockIds = null, key = '', stepPx = 1, slideRect = null} = {}) {
 if (!slide || !(selectedBlockIds instanceof Set) || selectedBlockIds.size === 0) return null;
 const dxPx = key === 'ArrowLeft' ? -stepPx : key === 'ArrowRight' ? stepPx : 0;
 const dyPx = key === 'ArrowUp' ? -stepPx : key === 'ArrowDown' ? stepPx : 0;
 if (dxPx === 0 && dyPx === 0) return null;

 const rectW = slideRect?.width > 0 ? slideRect.width : 960;
 const rectH = slideRect?.height > 0 ? slideRect.height : 540;
 const dxPct = (dxPx / rectW) * 100;
 const dyPct = (dyPx / rectH) * 100;

 const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
 const freeBlockPatches = [];
 const offsetsPatch = {};

 for (const token of selectedBlockIds) {
  if (typeof token !== 'string') continue;
  if (token.startsWith('free:')) {
   const id = token.slice(5);
   const fb = freeBlocks.find(b => b.id === id);
   if (!fb) continue;
   let nx = Math.round((fb.x + dxPct) * 10) / 10;
   let ny = Math.round((fb.y + dyPct) * 10) / 10;
   if (dxPx !== 0 && nx === fb.x) nx = Math.round((fb.x + Math.sign(dxPx) * 0.1) * 10) / 10;
   if (dyPx !== 0 && ny === fb.y) ny = Math.round((fb.y + Math.sign(dyPx) * 0.1) * 10) / 10;
   nx = Math.max(0, Math.min(92, nx));
   ny = Math.max(0, Math.min(90, ny));
   if (nx !== fb.x || ny !== fb.y) freeBlockPatches.push({id, x: nx, y: ny});
  } else if (token.startsWith('block:')) {
   const blockKey = token.slice(6);
   if (!blockKey) continue;
   const cur = slide.offsets?.[blockKey] ?? {x: 0, y: 0};
   const nx = Math.max(-500, Math.min(500, Math.round(cur.x + dxPx)));
   const ny = Math.max(-350, Math.min(350, Math.round(cur.y + dyPx)));
   if (nx !== cur.x || ny !== cur.y) offsetsPatch[blockKey] = {x: nx, y: ny};
  }
 }

 if (freeBlockPatches.length === 0 && Object.keys(offsetsPatch).length === 0) return null;
 return {
  type: 'slide.moveBlocks',
  slideId: slide.id,
  freeBlockPatches,
  ...(Object.keys(offsetsPatch).length ? {offsetsPatch} : {})
 };
}

/**
 * Avgör vilket steg i Esc-hierarkin som ska köras.
 */
export function resolveDeckEscapeAction({
 hasSuiteModal = false,
 hasRefPopover = false,
 modalKind = null,
 themePopOpen = false,
 embedPickerOpen = false,
 activeEditable = false,
 selectedBlockCount = 0,
 hasActiveFreeBlock = false,
 selectedThumbCount = 0,
 hasInsertTool = false,
 presenting = false
} = {}) {
 if (hasSuiteModal) return 'ignore';
 if (hasRefPopover) return 'ref-popover';
 if (modalKind || themePopOpen || embedPickerOpen) return 'close-modal';
 if (activeEditable) return 'blur-editable';
 if (selectedBlockCount > 0 || hasActiveFreeBlock || selectedThumbCount > 0 || hasInsertTool) return 'clear-selection';
 if (presenting) return 'exit-present';
 return 'none';
}
