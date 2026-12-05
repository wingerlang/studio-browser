// Datamodell för Studio | Deck: interaktiv presentation i realtid med instant-redigering, stegvis avslöjande, live-förflyttningar och granulär behörighetsstyrning.

import {ITEM_META_OP_TYPES, applyMetaOpToEntity, pruneItemMeta, stripItemMetaForRedacted} from '../core/itemMeta.mjs';
import {sanitizeImageUrl} from '../core/sanitize.mjs';
import {createSourceBinding, freezeSourceBinding, unfreezeSourceBinding} from '../protocol/contract.mjs';
import {createBaseDocMeta} from '../protocol/modelPrimitives.mjs';
import {resolveBuiltinConst} from '../protocol/graph.mjs';
import {getHostAdapter} from '../suite/hostAdapter.mjs';
import {applyLiveWidgetUpdate, canVoteInLiveWidgets, regenerateLiveWidgetIdsInText} from '../suite/liveWidgets.mjs';

const clampText = (s, max = 200) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const clampMultiline = (s, max = 2000) =>
 String(s ?? '')
  .replace(/\r\n/g, '\n')
  .trim()
  .slice(0, max);

const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const isEmbedRoomId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
const RESERVED_EMBED_PATH_SEGMENTS = new Set(['new', 'edit', 'create', 'settings', 'index']);
const fail = error => ({ok: false, error});

export const DECK_LAYOUTS = ['title', 'bullets', 'split', 'quote', 'embed', 'toc', 'upcoming', 'spotlight', 'qa-live', 'kpi-digest', 'source-view'];
export const DECK_TRANSITIONS = ['slide', 'fade', 'zoom', 'rotate', 'pixelate', 'flip', 'none'];
export const DECK_REVEAL_MODES = ['all', 'top-down', 'pop', 'unblur', 'slide-up', 'zoom-in', 'typewriter'];
export const DECK_FONTS = ['consid', 'sans', 'serif', 'mono'];
export const DECK_SLIDE_NUMBER_MODES = ['off', 'number', 'fraction'];
export const DECK_SLIDE_NUMBER_POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'header', 'footer'];
export const DECK_ZONE_ALIGNS = ['left', 'center', 'right'];
export const DECK_ZONE_ORIENTATIONS = ['horizontal', 'vertical'];
export const DECK_FREE_BLOCK_KINDS = ['text', 'heading', 'subheading', 'bullet', 'quote', 'badge', 'image'];

const DYNAMIC_EXPR_RE = /\{\{[^}]+\}\}|\[\[ref:[^\]]+\]\]|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_]/i;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const capitalize = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

/** @param {Date | number | string} [dateInput] */
export function toIsoDateStockholm(dateInput = new Date()) {
 const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
 if (Number.isNaN(d.getTime())) return '';
 const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
 }).formatToParts(d);
 const get = t => parts.find(p => p.type === t)?.value ?? '';
 return `${get('year')}-${get('month')}-${get('day')}`;
}

function parseIsoNoon(iso) {
 if (!ISO_DATE_RE.test(String(iso || ''))) return null;
 const d = new Date(`${iso}T12:00:00Z`);
 return Number.isNaN(d.getTime()) ? null : d;
}

function formatSvDate(iso, options) {
 const d = parseIsoNoon(iso);
 if (!d) return iso || '';
 const out = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  ...options
 }).format(d);
 return options?.month === 'short' ? out.replace(/\./g, '') : out;
}

function formatDaysUntilSv(targetIso, refIso) {
 const t = parseIsoNoon(targetIso);
 const r = parseIsoNoon(refIso);
 if (!t || !r) return targetIso;
 const diff = Math.round((t.getTime() - r.getTime()) / 86400000);
 if (diff === 0) return 'idag!';
 if (diff === 1) return 'imorgon';
 if (diff > 1) return `${diff} dagar kvar`;
 if (diff === -1) return 'igår';
 return `passerat för ${Math.abs(diff)} dagar sedan`;
}

export function getDeckContext(stateOrRaw, fallbackOfficeName = '') {
 const c = stateOrRaw?.context ?? stateOrRaw ?? {};
 const frozenValues =
  c.frozenValues && typeof c.frozenValues === 'object'
   ? {
      nowIso: ISO_DATE_RE.test(String(c.frozenValues.nowIso || '')) ? c.frozenValues.nowIso : '',
      organizationName: clampText(c.frozenValues.organizationName || c.frozenValues.orgName || '', 80),
      officeName: clampText(c.frozenValues.officeName, 80),
      meetingDate: ISO_DATE_RE.test(String(c.frozenValues.meetingDate || '')) ? c.frozenValues.meetingDate : '',
      meetingTime: clampText(c.frozenValues.meetingTime, 20),
      periodStart: ISO_DATE_RE.test(String(c.frozenValues.periodStart || '')) ? c.frozenValues.periodStart : '',
      periodEnd: ISO_DATE_RE.test(String(c.frozenValues.periodEnd || '')) ? c.frozenValues.periodEnd : ''
     }
   : null;
 return {
  organizationName: clampText(c.organizationName || c.orgName || '', 80),
  officeName: clampText(c.officeName || c.office || fallbackOfficeName, 80),
  meetingDate: ISO_DATE_RE.test(String(c.meetingDate || c.date || '')) ? c.meetingDate || c.date : '',
  meetingTime: clampText(c.meetingTime || c.time, 20),
  periodStart: ISO_DATE_RE.test(String(c.periodStart || '')) ? c.periodStart : '',
  periodEnd: ISO_DATE_RE.test(String(c.periodEnd || '')) ? c.periodEnd : '',
  seriesId: typeof c.seriesId === 'string' || typeof c.seriesId === 'number' ? String(c.seriesId).slice(0, 64) : null,
  eventId: typeof c.eventId === 'string' || typeof c.eventId === 'number' ? String(c.eventId).slice(0, 64) : null,
  frozenAt: typeof c.frozenAt === 'string' && c.frozenAt ? c.frozenAt.slice(0, 40) : null,
  frozenValues
 };
}

export function resolveDeckTokens(text, stateOrContext = null, opts = {}) {
 const str = String(text ?? '');
 const hasMustache = str.includes('{{');
 const hasConst = /@(?:konst|const)\./i.test(str);
 if (!hasMustache && !hasConst) return str;
 const ctx = getDeckContext(stateOrContext, opts.fallbackOfficeName || '');
 const active = ctx.frozenAt && ctx.frozenValues ? ctx.frozenValues : ctx;
 const todayIso = active.nowIso || toIsoDateStockholm(opts.nowDate ?? new Date());
 const meetingIso = active.meetingDate || todayIso;
 const periodEndIso = active.periodEnd || meetingIso;
 const periodStartIso = active.periodStart || '';
 const org = active.organizationName || clampText(opts.organizationName || getHostAdapter().defaultOrganizationName || '', 80);
 const office = active.officeName || clampText(opts.fallbackOfficeName || org || 'Organisation', 80);
 const effectiveNow = active.nowIso ? new Date(`${active.nowIso}T12:00:00Z`) : (opts.nowDate ?? new Date());

 let out = str;
 if (hasMustache) {
  out = out.replace(/\{\{\s*([@a-zA-ZåäöÅÄÖ0-9_.:-]+)\s*\}\}/g, (match, rawKey) => {
   const key = String(rawKey);
   if (key === 'today') return todayIso;
   if (key === 'today.long')
    return formatSvDate(todayIso, {
     day: 'numeric',
     month: 'long',
     year: 'numeric'
    });
   if (key === 'today.weekday') return formatSvDate(todayIso, {weekday: 'long'});
   if (key === 'meeting.date') return meetingIso;
   if (key === 'meeting.date.long')
    return formatSvDate(meetingIso, {
     day: 'numeric',
     month: 'long',
     year: 'numeric'
    });
   if (key === 'meeting.time') return active.meetingTime || '';
   if (key === 'meeting.month') return capitalize(formatSvDate(meetingIso, {month: 'long', year: 'numeric'}));
   if (key === 'org.name') return org || 'Organisation';
   if (key === 'org.prefix') return org && org.toLowerCase() !== office.toLowerCase() ? `${org} ` : '';
   if (key === 'office.name') return office;
   if (key === 'period.range') {
    if (!periodStartIso) return formatSvDate(periodEndIso, {day: 'numeric', month: 'short'});
    return `${formatSvDate(periodStartIso, {day: 'numeric', month: 'short'})} – ${formatSvDate(periodEndIso, {day: 'numeric', month: 'short'})}`;
   }
   if (key === 'period.days') {
    const s = parseIsoNoon(periodStartIso);
    const e = parseIsoNoon(periodEndIso);
    if (!s || !e) return '';
    return `${Math.max(0, Math.round((e.getTime() - s.getTime()) / 86400000))} dagar`;
   }
   if (key.startsWith('daysUntil:')) {
    const target = key.slice('daysUntil:'.length).trim();
    return ISO_DATE_RE.test(target) ? formatDaysUntilSv(target, todayIso) : match;
   }
   if (key === 'slide.number') return opts.slideNumber !== undefined ? String(opts.slideNumber) : match;
   if (key === 'slide.total') return opts.slideTotal !== undefined ? String(opts.slideTotal) : match;
   if (key === 'slide.section') return opts.sectionName ?? '';
   if (/^@?(?:konst|const)\./i.test(key)) {
    const hit = resolveBuiltinConst(key, effectiveNow);
    if (hit) return String(hit.value);
   }
   return match;
  });
 }

 if (/@(?:konst|const)\./i.test(out)) {
  out = out.replace(/@(?:konst|const)\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)/gi, (match, rawKey) => {
   const hit = resolveBuiltinConst(rawKey, effectiveNow);
   return hit ? String(hit.value) : match;
  });
 }

 return out;
}

export function computeAutoToc(state, {tocSlideId = null, fallbackOfficeName = '', nowDate = undefined} = {}) {
 const slides = state?.slides ?? [];
 const tocIdx = tocSlideId ? slides.findIndex(s => s.id === tocSlideId) : -1;
 const ctx = getDeckContext(state, fallbackOfficeName);
 const items = [];
 let totalMinutes = 0;

 for (let idx = 0; idx < slides.length; idx++) {
  const s = slides[idx];
  if (s.hidden) continue;
  const included = s.includeInToc === true || (s.includeInToc !== false && !['title', 'toc', 'qa-live'].includes(s.layout));
  if (!included) continue;

  const mins = typeof s.estimatedMinutes === 'number' && s.estimatedMinutes > 0 ? s.estimatedMinutes : 0;
  totalMinutes += mins;

  const groupName = clampText(s.sectionGroup, 80);
  const prevItem = items[items.length - 1];
  if (groupName && prevItem && prevItem.sectionGroup === groupName && prevItem.lastSlideIdx === idx - 1) {
   prevItem.slideCount += 1;
   prevItem.lastSlideIdx = idx;
   prevItem.estimatedMinutes = (prevItem.estimatedMinutes || 0) + mins || null;
   if (state.activeSlideId === s.id) prevItem.isCurrent = true;
   continue;
  }

  const rawTitle = clampText(s.tocTitle, 120) || s.title || 'Slide';
  const resolvedTitle = resolveDeckTokens(
   groupName || rawTitle,
   {context: ctx},
   {
    fallbackOfficeName,
    nowDate,
    slideNumber: idx + 1,
    slideTotal: slides.length,
    sectionName: groupName
   }
  );

  items.push({
   slideId: s.id,
   index: idx,
   lastSlideIdx: idx,
   number: items.length + 1,
   title: resolvedTitle,
   sectionGroup: groupName,
   ownerName: clampText(s.ownerName, 60),
   estimatedMinutes: mins || null,
   slideCount: 1,
   isCurrent: state.activeSlideId === s.id,
   isDone: tocIdx >= 0 && idx < tocIdx
  });
 }

 return {
  items: items.map(({lastSlideIdx: _ignore, ...rest}) => rest),
  totalMinutes
 };
}

const clampRotation = (v, fallback = 0) => {
 const n = Number(v);
 return Number.isFinite(n) ? Math.max(-180, Math.min(180, Math.round(n))) : fallback;
};

const clampOffset = (v, min, max, fallback = 0) => {
 const n = Number(v);
 return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
};

function sanitizeZoneConfig(raw, defaults = {}) {
 const z = raw && typeof raw === 'object' ? raw : {};
 const defAlign = DECK_ZONE_ALIGNS.includes(defaults.align) ? defaults.align : 'left';
 const defOrient = DECK_ZONE_ORIENTATIONS.includes(defaults.orientation) ? defaults.orientation : 'horizontal';
 return {
  align: DECK_ZONE_ALIGNS.includes(z.align) ? z.align : defAlign,
  orientation: DECK_ZONE_ORIENTATIONS.includes(z.orientation) ? z.orientation : defOrient,
  rotation: clampRotation(z.rotation, defaults.rotation ?? 0),
  offsetX: clampOffset(z.offsetX, -200, 200, 0),
  offsetY: clampOffset(z.offsetY, -160, 160, 0)
 };
}

function sanitizeSlideNumber(raw) {
 const n = raw && typeof raw === 'object' ? raw : {};
 return {
  mode: DECK_SLIDE_NUMBER_MODES.includes(n.mode) ? n.mode : 'off',
  position: DECK_SLIDE_NUMBER_POSITIONS.includes(n.position) ? n.position : 'bottom-right',
  orientation: DECK_ZONE_ORIENTATIONS.includes(n.orientation) ? n.orientation : 'horizontal',
  rotation: clampRotation(n.rotation, 0),
  offsetX: clampOffset(n.offsetX, -160, 160, 0),
  offsetY: clampOffset(n.offsetY, -160, 160, 0)
 };
}

export function getDeckMaster(state) {
 const m = state?.master || {};
 const rawZones = m.zones && typeof m.zones === 'object' ? m.zones : {};
 return {
  header: String(m.header ?? ''),
  footer: String(m.footer ?? ''),
  leftZone: String(m.leftZone ?? ''),
  rightZone: String(m.rightZone ?? ''),
  showDeckTitleInFooter: Boolean(m.showDeckTitleInFooter),
  slideNumber: sanitizeSlideNumber(m.slideNumber),
  zones: {
   header: sanitizeZoneConfig(rawZones.header, {align: 'left'}),
   footer: sanitizeZoneConfig(rawZones.footer, {align: 'left'}),
   leftZone: sanitizeZoneConfig(rawZones.leftZone, {align: 'center'}),
   rightZone: sanitizeZoneConfig(rawZones.rightZone, {align: 'center'}),
   content: sanitizeZoneConfig(rawZones.content, {align: 'left'})
  },
  font: DECK_FONTS.includes(m.font) ? m.font : 'consid',
  stageSize:
   m.stageSize && Number(m.stageSize.w) >= 480 && Number(m.stageSize.h) >= 300
    ? {
       w: Math.min(1600, Number(m.stageSize.w)),
       h: Math.min(1000, Number(m.stageSize.h))
      }
    : {w: 960, h: 540}
 };
}

function slideHasDynamicText(slide) {
 if (!slide || typeof slide !== 'object') return false;
 const candidates = [
  slide.title,
  slide.subtitle,
  slide.body,
  slide.leftTitle,
  slide.leftBody,
  slide.rightTitle,
  slide.rightBody,
  slide.quoteAuthor,
  slide.spotlight?.dateBadge,
  ...(Array.isArray(slide.spotlight?.facts) ? slide.spotlight.facts.flatMap(f => [f?.label, f?.value]) : []),
  ...(Array.isArray(slide.kpis) ? slide.kpis.flatMap(k => [k?.value, k?.label]) : []),
  ...(Array.isArray(slide.freeBlocks) ? slide.freeBlocks.map(fb => fb?.text) : [])
 ];
 return candidates.some(v => typeof v === 'string' && DYNAMIC_EXPR_RE.test(v));
}

export function getSlideAutoStatus(slide, state = null) {
 if (!slide || typeof slide !== 'object') return null;
 if (slide.layout === 'source-view' && slide.sourceBinding?.sourceId) {
  if (slide.sourceBinding.mode === 'snapshot') {
   return {
    isAuto: false,
    frozen: true,
    kind: 'source-snapshot',
    label: 'Fryst',
    title: 'Ögonblicksbild — automatisk uppdatering pausad'
   };
  }
  return {
   isAuto: true,
   frozen: false,
   kind: 'source-live',
   label: 'Auto',
   title: 'Uppdateras automatiskt från Source'
  };
 }
 if (slide.layout === 'toc') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'toc',
   label: 'Auto',
   title: 'Agendan uppdateras automatiskt från presentationens slides'
  };
 }
 if (slide.layout === 'upcoming') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'upcoming',
   label: 'Auto',
   title: 'Hämtar och synkar kommande händelser automatiskt'
  };
 }
 if (slide.layout === 'qa-live') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'qa-live',
   label: 'Live',
   title: 'Uppdateras i realtid med inkomna frågor'
  };
 }
 if (slide.layout === 'embed' && slide.embedRoomId) {
  return {
   isAuto: true,
   frozen: false,
   kind: 'embed',
   label: 'Live',
   title: 'Inbäddat live-verktyg uppdateras i realtid'
  };
 }
 if (slide.liveRef) {
  return {
   isAuto: true,
   frozen: false,
   kind: 'live-ref',
   label: 'Auto',
   title: 'Live-länkad — uppdateras automatiskt från källan'
  };
 }
 if (slideHasDynamicText(slide)) {
  if (getDeckContext(state).frozenAt) {
   return {
    isAuto: false,
    frozen: true,
    kind: 'tokens-frozen',
    label: 'Fryst',
    title: 'Dynamiska värden är frysta i arkivkopia'
   };
  }
  return {
   isAuto: true,
   frozen: false,
   kind: 'tokens',
   label: 'Auto',
   title: 'Innehåller dynamiska värden som uppdateras automatiskt'
  };
 }
 return null;
}

export const DECK_TEMPLATES = {
 blank: {
  id: 'blank',
  name: 'Tom presentation (förvalt)',
  slides: [
   {
    layout: 'title',
    title: 'Ny presentation',
    subtitle: 'Klicka direkt på texten för att redigera',
    accent: '#38bdf8'
   }
  ]
 },
 kickoff: {
  id: 'kickoff',
  name: 'Workshop-kickoff (4 slides)',
  slides: [
   {
    layout: 'title',
    title: 'Välkommen till workshopen',
    subtitle: 'Mål, spelregler och dagens agenda',
    accent: '#38bdf8'
   },
   {
    layout: 'bullets',
    title: 'Agenda',
    body: '- Check-in och nuläge\n- Gemensam prioritering\n- Nästa steg & ansvar',
    accent: '#a855f7',
    revealMode: 'top-down'
   },
   {
    layout: 'split',
    title: 'Fokusområden',
    leftTitle: 'Det vi gör nu',
    leftBody: 'Snabba vinster och tydliga mål',
    rightTitle: 'Det vi pausar',
    rightBody: 'Spår som inte skapar värde i Q4',
    accent: '#34d399'
   },
   {
    layout: 'quote',
    title: 'Avslutande fråga',
    body: 'Vad är det viktigaste beslutet vi tar med oss härifrån?',
    quoteAuthor: 'Facilitator',
    accent: '#fbbf24'
   }
  ]
 },
 retro_summary: {
  id: 'retro_summary',
  name: 'Retrospektiv & Beslut (3 slides)',
  slides: [
   {
    layout: 'title',
    title: 'Sprint-återblick',
    subtitle: 'Lärdomar, firanden och åtgärder',
    accent: '#f43f5e'
   },
   {
    layout: 'split',
    title: 'Det gick bra / Kan bli bättre',
    leftTitle: 'Styrkor',
    leftBody: 'Tydligt samarbete och stabila leveranser',
    rightTitle: 'Förbättringar',
    rightBody: 'Kortare feedbackloopar i granskning',
    accent: '#38bdf8'
   },
   {
    layout: 'bullets',
    title: 'Beslutade åtgärder',
    body: '- Automatiserad check före merge\n- Veckovis 15-minuters demo\n- Tydligare ägarskap per epic',
    accent: '#34d399',
    revealMode: 'top-down'
   }
  ]
 },
 pitch: {
  id: 'pitch',
  name: 'Demo & Pitch (4 slides)',
  slides: [
   {
    layout: 'title',
    title: 'Produktdemo',
    subtitle: 'Problem, lösning och nästa steg',
    accent: '#6366f1'
   },
   {
    layout: 'bullets',
    title: 'Utmaningen',
    body: '- Splittrade verktyg och manuella steg\n- Svårt att fånga gruppens energi i realtid',
    accent: '#f43f5e',
    revealMode: 'pop'
   },
   {
    layout: 'split',
    title: 'Lösningen',
    leftTitle: 'Före',
    leftBody: 'Statiska slides och tappad uppmärksamhet',
    rightTitle: 'Efter',
    rightBody: 'Levande slides med Pulse, Board och Q&A',
    accent: '#34d399'
   },
   {
    layout: 'quote',
    title: 'Feedback',
    body: 'Vad tycker ni fungerar bäst – och vad saknas?',
    quoteAuthor: 'Live Q&A',
    accent: '#fbbf24'
   }
  ]
 },
 monthly_meeting: {
  id: 'monthly_meeting',
  name: 'Månadsmöte (Living Deck)',
  slides: [
   {
    layout: 'title',
    title: '{{org.prefix}}{{office.name}} · Månadsmöte',
    subtitle: '{{meeting.date.long}}',
    accent: '#a855f7',
    notes: 'Välkommen! Datum och kontor hämtas automatiskt från möteskontexten.'
   },
   {
    layout: 'toc',
    title: 'Agenda',
    subtitle: 'Uppdateras automatiskt utifrån presentationens slides',
    accent: '#38bdf8',
    showTocProgress: true,
    revealMode: 'top-down'
   },
   {
    layout: 'kpi-digest',
    title: 'Kort om siffror och annat kul',
    subtitle: 'Period: {{period.range}}',
    ownerName: 'Ledning',
    estimatedMinutes: 5,
    accent: '#34d399',
    kpis: [
     {
      value: '304 MSEK',
      label: 'Omsättning',
      delta: 'Månadsrekord',
      source: 'Månadsrapport'
     },
     {
      value: '12,2 MSEK',
      label: 'Regionresultat',
      delta: 'All-time high',
      source: 'Månadsrapport'
     },
     {
      value: '{{office.name}}',
      label: 'Kontorspuls',
      delta: 'Synkad',
      source: 'Värdapp'
     }
    ],
    body: '- Nyckeltal & höjdpunkter från verksamheten\n- Ekonomi- och marknadsläge inför kommande månad',
    revealMode: 'top-down'
   },
   {
    layout: 'bullets',
    title: 'Smått och gott från sälj',
    sectionGroup: 'Smått och gott från sälj',
    ownerName: 'Sälj',
    estimatedMinutes: 5,
    accent: '#f59e0b',
    body: '- Nya affärer, uppdrag och kundförfrågningar\n- Saker där kollegor gärna får tipsa'
   },
   {
    layout: 'bullets',
    title: 'AMO, Friskvårdsgruppen & Aktivitetskommittén',
    ownerName: 'AMO & Aktivitetsgruppen',
    estimatedMinutes: 5,
    accent: '#ec4899',
    body: '- Hälsningar från skyddsombud och trivselgrupper\n- Kommande initiativ och önskemål'
   },
   {
    layout: 'upcoming',
    title: 'Planerade aktiviteter',
    subtitle: 'Levande aggregat från kalender & Outlook',
    ownerName: 'Kontoret',
    estimatedMinutes: 4,
    accent: '#38bdf8',
    dataBinding: {
     source: getHostAdapter().eventsSourceKey || 'upcoming_events',
     horizonDays: 60,
     includeOutlook: true,
     includeRoutines: true,
     viewStyle: 'timeline',
     selectedUids: [],
     customOverrides: {},
     manualItems: [],
     routineFooter: 'Dessutom tisdagsfika och torsdagsfrukost!',
     promptFooter: 'Har jag missat något?',
     lastSyncedAt: '',
     cachedItems: []
    },
    revealMode: 'top-down'
   },
   {
    layout: 'split',
    title: 'App, verktyg & repetition',
    leftTitle: 'Tips & trix',
    leftBody: 'Snabba genvägar i vardagen och uppdateringar i våra appar',
    rightTitle: 'Trygghet & kontorsrutin',
    rightBody: 'Kom ihåg nödutgångar, samlingsplats och att hålla dörrar låsta',
    ownerName: 'Kontoret',
    estimatedMinutes: 4,
    accent: '#818cf8'
   },
   {
    layout: 'qa-live',
    title: 'Frågor? Eller har jag missat något?',
    subtitle: 'Scanna QR-koden eller skicka in direkt i chatten',
    accent: '#fbbf24',
    qaConfig: {
     subprompt: 'Alla obesvarade frågor kan sparas direkt till anteckningar efter mötet.',
     showQr: true,
     qaSource: 'deck-qa',
     pulseRoomId: ''
    }
   }
  ]
 }
};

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

function sanitizeOffsets(raw) {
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
 return /^(?:#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}|tone:\d{1,2})$/.test(s) ? s : '';
};

function sanitizeFreeBlock(raw = {}, fallbackId = 'fb_1') {
 const xNum = Number(raw?.x);
 const yNum = Number(raw?.y);
 const x = Number.isFinite(xNum) ? Math.max(0, Math.min(92, Math.round(xNum * 10) / 10)) : 10;
 const y = Number.isFinite(yNum) ? Math.max(0, Math.min(90, Math.round(yNum * 10) / 10)) : 18;
 const wNum = raw?.w === null || raw?.w === undefined || raw?.w === '' ? null : Number(raw.w);
 const w = wNum !== null && Number.isFinite(wNum) ? Math.max(110, Math.min(900, Math.round(wNum))) : null;
 const hNum = raw?.h === null || raw?.h === undefined || raw?.h === '' ? null : Number(raw.h);
 const h = hNum !== null && Number.isFinite(hNum) ? Math.max(60, Math.min(760, Math.round(hNum))) : null;
 const zIndex = clampFreeBlockZIndex(raw?.zIndex);
 const bg = sanitizeBlockColor(raw?.bg);
 const cleanMeta = pruneItemMeta(raw?.meta);
 return {
  id: isId(raw?.id) ? raw.id : fallbackId,
  kind: DECK_FREE_BLOCK_KINDS.includes(raw?.kind) ? raw.kind : 'text',
  text: clampMultiline(raw?.text ?? '', 1000),
  imageUrl: sanitizeImageUrl(raw?.imageUrl, {maxLength: 600}),
  x,
  y,
  w,
  ...(h !== null ? {h} : {}),
  ...(zIndex !== undefined ? {zIndex} : {}),
  align: DECK_ZONE_ALIGNS.includes(raw?.align) ? raw.align : 'left',
  color: sanitizeBlockColor(raw?.color),
  ...(bg ? {bg} : {}),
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
  notes: clampMultiline(raw.notes, 2000),
  includeInToc,
  tocTitle: clampText(raw.tocTitle, 120),
  sectionGroup: clampText(raw.sectionGroup, 80),
  ownerName: clampText(raw.ownerName, 60),
  estimatedMinutes: estMins,
  hidden: Boolean(raw.hidden),
  showTocProgress: Boolean(raw.showTocProgress),
  freeBlocks: sanitizeFreeBlocks(raw.freeBlocks),
  ...(raw.dataBinding ? {dataBinding: sanitizeDataBinding(raw.dataBinding)} : layout === 'upcoming' ? {dataBinding: sanitizeDataBinding({})} : {}),
  ...(raw.spotlight ? {spotlight: sanitizeSpotlight(raw.spotlight)} : layout === 'spotlight' ? {spotlight: sanitizeSpotlight({})} : {}),
  ...(raw.qaConfig ? {qaConfig: sanitizeQaConfig(raw.qaConfig)} : layout === 'qa-live' ? {qaConfig: sanitizeQaConfig({})} : {}),
  ...(Array.isArray(raw.kpis) && raw.kpis.length ? {kpis: sanitizeKpis(raw.kpis)} : layout === 'kpi-digest' ? {kpis: []} : {}),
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

export function getDeckPermissions(state) {
 const p = state?.permissions ?? {};
 return {
  editMode: ['admin', 'collab', 'add_only'].includes(p.editMode) ? p.editMode : 'admin',
  navMode: p.navMode === 'follow' || state?.followOnly ? 'follow' : 'free',
  allowQa: p.allowQa !== false,
  allowReactions: p.allowReactions !== false
 };
}

export function canEditSlides(state, actor) {
 if (actor?.role === 'admin') return true;
 return getDeckPermissions(state).editMode === 'collab';
}

export function canAddSlides(state, actor) {
 if (actor?.role === 'admin') return true;
 const mode = getDeckPermissions(state).editMode;
 return mode === 'collab' || mode === 'add_only';
}

export function createDeckState({
 id = 'd_1',
 title = 'Concept | Deck',
 template = 'blank',
 createdAt = Date.now(),
 organizationName = '',
 officeName = '',
 meetingDate = '',
 periodStart = ''
} = {}) {
 const tpl = DECK_TEMPLATES[template] ?? DECK_TEMPLATES.blank;
 const slides = tpl.slides.map((s, idx) => makeSlide(s, `s_${idx + 1}`));
 return {
  ...createBaseDocMeta('deck', {createdAt}),
  id,
  title: clampText(title, 120) || 'Concept | Deck',
  createdAt,
  seq: 0,
  theme: 'space',
  surface: 'nebula',
  followOnly: false,
  context: getDeckContext({
   organizationName,
   officeName,
   meetingDate: meetingDate || (template === 'monthly_meeting' ? toIsoDateStockholm(createdAt) : ''),
   periodStart
  }),
  permissions: {
   editMode: 'admin',
   navMode: 'free',
   allowQa: true,
   allowReactions: true
  },
  master: getDeckMaster({}),
  activeSlideId: slides[0]?.id ?? 's_1',
  slides,
  qa: [],
  reactions: [],
  timer: null,
  watermark: null,
  liveWidgets: {}
 };
}

export const DECK_OPS = {
 'slide.goto'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan styra allas aktiva slide.');
  const exists = state.slides.some(s => s.id === op.slideId);
  if (!exists) return fail('Sliden finns inte.');
  return {
   ok: true,
   state: {...state, activeSlideId: op.slideId},
   touched: {meta: true}
  };
 },

 'slide.step'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Bara facilitatorn kan stega avslöjandet.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const nextStep =
   typeof op.step === 'number' ? Math.max(0, Math.min(30, op.step)) : Math.max(0, Math.min(30, (prev.revealStep ?? 0) + (Number(op.delta) || 1)));
  const slides = state.slides.map((s, i) => (i === idx ? {...s, revealStep: nextStep} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.add'(state, op, actor) {
  if (!canAddSlides(state, actor)) return fail('Behörighet saknas för att lägga till slides.');
  if (state.slides.length >= 60) return fail('Max 60 slides per presentation.');
  const nextNum = state.slides.length + 1 + Math.floor(Math.random() * 100);
  const id = isId(op.id) && !state.slides.some(s => s.id === op.id) ? op.id : `s_${state.seq + 1}_${nextNum}`;
  const slide = makeSlide({...op, ...(op.slide ?? {}), id}, id);
  const idx = op.afterId ? state.slides.findIndex(s => s.id === op.afterId) : -1;
  const slides = [...state.slides];
  if (idx >= 0) slides.splice(idx + 1, 0, slide);
  else slides.push(slide);
  return {
   ok: true,
   state: {
    ...state,
    slides,
    activeSlideId: op.activate === false ? state.activeSlideId : slide.id
   },
   touched: {slides: true}
  };
 },

 'slide.update'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att redigera slides.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const mergedOffsets = op.patch?.offsets === null ? {} : op.patch?.offsets ? {...(prev.offsets ?? {}), ...op.patch.offsets} : prev.offsets;
  const mergedSizes = op.patch?.sizes === null ? {} : op.patch?.sizes ? {...(prev.sizes ?? {}), ...op.patch.sizes} : prev.sizes;
  const mergedBlockEffects =
   op.patch?.blockEffects === null
    ? {}
    : op.patch?.replaceBlockEffects && op.patch?.blockEffects
      ? op.patch.blockEffects
      : op.patch?.blockEffects
        ? {...(prev.blockEffects ?? {}), ...op.patch.blockEffects}
        : prev.blockEffects;
  const next = makeSlide(
   {
    ...prev,
    ...(op.patch ?? {}),
    offsets: mergedOffsets,
    sizes: mergedSizes,
    blockEffects: mergedBlockEffects,
    id: prev.id,
    ...(actor?.id ? {updatedById: actor.id} : {}),
    ...(actor?.name ? {updatedByName: actor.name} : {})
   },
   prev.id
  );
  const slides = state.slides.map((s, i) => (i === idx ? next : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.appendBullet'(state, op, actor) {
  if (!canAddSlides(state, actor)) return fail('Behörighet saknas för att lägga till punkter.');
  const text = clampText(op.text, 200);
  if (!text) return fail('Skriv en punkt.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const body = prev.body ? `${prev.body}\n- ${text}` : `- ${text}`;
  const slides = state.slides.map((s, i) => (i === idx ? makeSlide({...s, body}, s.id) : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.delete'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ta bort slides.');
  if (state.slides.length <= 1) return fail('Minst en slide måste finnas kvar.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const slides = state.slides.filter(s => s.id !== op.slideId);
  const activeSlideId = state.activeSlideId === op.slideId ? (slides[Math.min(idx, slides.length - 1)]?.id ?? slides[0].id) : state.activeSlideId;
  return {
   ok: true,
   state: {...state, slides, activeSlideId},
   touched: {slides: true}
  };
 },

 'slide.move'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra ordning.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const target =
   typeof op.index === 'number'
    ? Math.max(0, Math.min(state.slides.length - 1, op.index))
    : Math.max(0, Math.min(state.slides.length - 1, idx + (Number(op.direction) || 0)));
  if (target === idx) return {ok: true, state, touched: {}};
  const slides = [...state.slides];
  const [item] = slides.splice(idx, 1);
  slides.splice(target, 0, item);
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'deck.follow'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra följ-läge.');
  const followOnly = Boolean(op.followOnly);
  const permissions = {
   ...getDeckPermissions(state),
   navMode: followOnly ? 'follow' : 'free'
  };
  return {
   ok: true,
   state: {...state, followOnly, permissions},
   touched: {meta: true}
  };
 },

 'deck.permissions'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra behörigheter.');
  const cur = getDeckPermissions(state);
  const next = {
   editMode: ['admin', 'collab', 'add_only'].includes(op.editMode) ? op.editMode : cur.editMode,
   navMode: ['free', 'follow'].includes(op.navMode) ? op.navMode : cur.navMode,
   allowQa: op.allowQa === undefined ? cur.allowQa : Boolean(op.allowQa),
   allowReactions: op.allowReactions === undefined ? cur.allowReactions : Boolean(op.allowReactions)
  };
  return {
   ok: true,
   state: {
    ...state,
    followOnly: next.navMode === 'follow',
    permissions: next
   },
   touched: {meta: true}
  };
 },

 'deck.title'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att byta titel.');
  const title = clampText(op.title, 160);
  if (!title) return fail('Titeln kan inte vara tom.');
  return {ok: true, state: {...state, title}, touched: {meta: true}};
 },

 'deck.theme'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan byta tema.');
  const raw = String(op.theme ?? '')
   .trim()
   .toLowerCase();
  const alias =
   {
    ambience: 'space',
    aurora: 'space',
    sky: 'space',
    dark: 'space',
    water: 'ocean',
    light: 'simple'
   }[raw] ?? raw;
  const theme = alias || 'space';
  return {ok: true, state: {...state, theme}, touched: {meta: true}};
 },

 'deck.surface'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att byta rymd-yta.');
  const surface = ['nebula', 'aurora', 'void', 'solar', 'cyber', 'clean'].includes(op.surface) ? op.surface : 'nebula';
  return {ok: true, state: {...state, surface}, touched: {meta: true}};
 },

 'deck.master'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Du saknar behörighet att ändra tema-master.');
  const cur = getDeckMaster(state);
  const nextZones = {...cur.zones};
  if (op.zones && typeof op.zones === 'object') {
   for (const key of ['header', 'footer', 'leftZone', 'rightZone', 'content']) {
    if (op.zones[key] && typeof op.zones[key] === 'object') {
     nextZones[key] = sanitizeZoneConfig(
      {...cur.zones[key], ...op.zones[key]},
      key === 'leftZone' || key === 'rightZone' ? {align: 'center'} : {align: 'left'}
     );
    }
   }
  }
  const next = {
   header: op.header !== undefined ? clampText(op.header, 140) : cur.header,
   footer: op.footer !== undefined ? clampText(op.footer, 140) : cur.footer,
   leftZone: op.leftZone !== undefined ? clampText(op.leftZone, 80) : cur.leftZone,
   rightZone: op.rightZone !== undefined ? clampText(op.rightZone, 80) : cur.rightZone,
   showDeckTitleInFooter: op.showDeckTitleInFooter !== undefined ? Boolean(op.showDeckTitleInFooter) : cur.showDeckTitleInFooter,
   slideNumber: op.slideNumber && typeof op.slideNumber === 'object' ? sanitizeSlideNumber({...cur.slideNumber, ...op.slideNumber}) : cur.slideNumber,
   zones: nextZones,
   font: DECK_FONTS.includes(op.font) ? op.font : cur.font,
   stageSize:
    op.stageSize !== undefined
     ? op.stageSize && Number(op.stageSize.w) >= 480 && Number(op.stageSize.h) >= 300
      ? {
         w: Math.min(1600, Math.round(Number(op.stageSize.w))),
         h: Math.min(1000, Math.round(Number(op.stageSize.h)))
        }
      : {w: 960, h: 540}
     : cur.stageSize
  };
  return {
   ok: true,
   state: {...state, master: next},
   touched: {meta: true}
  };
 },

 'deck.restore'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Du saknar behörighet att ångra.');
  const snap = op.snapshot;
  if (!snap || !Array.isArray(snap.slides)) return fail('Ogiltig historikpunkt.');
  return {
   ok: true,
   state: {
    ...state,
    title: snap.title ?? state.title,
    theme: snap.theme ?? state.theme,
    master: snap.master ?? state.master,
    context: snap.context ?? state.context,
    slides: snap.slides,
    activeSlideId: snap.activeSlideId ?? state.activeSlideId,
    liveWidgets:
     snap.liveWidgets && typeof snap.liveWidgets === 'object' && !Array.isArray(snap.liveWidgets)
      ? snap.liveWidgets
      : state.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets)
        ? state.liveWidgets
        : {}
   },
   touched: {slides: true, meta: true}
  };
 },

 'deck.context.set'(state, op, actor, at) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra möteskontext.');
  const cur = getDeckContext(state);
  if (op.action === 'unfreeze') {
   return {
    ok: true,
    state: {
     ...state,
     context: {...cur, frozenAt: null, frozenValues: null}
    },
    touched: {meta: true}
   };
  }
  const merged = getDeckContext({
   context: {
    ...cur,
    ...(op.organizationName !== undefined ? {organizationName: op.organizationName} : {}),
    ...(op.officeName !== undefined ? {officeName: op.officeName} : {}),
    ...(op.meetingDate !== undefined ? {meetingDate: op.meetingDate} : {}),
    ...(op.meetingTime !== undefined ? {meetingTime: op.meetingTime} : {}),
    ...(op.periodStart !== undefined ? {periodStart: op.periodStart} : {}),
    ...(op.periodEnd !== undefined ? {periodEnd: op.periodEnd} : {}),
    ...(op.seriesId !== undefined ? {seriesId: op.seriesId} : {}),
    ...(op.eventId !== undefined ? {eventId: op.eventId} : {})
   }
  });
  if (op.action === 'freeze') {
   const nowIso = toIsoDateStockholm(at);
   const frozenValues = {
    nowIso,
    organizationName: merged.organizationName,
    officeName: merged.officeName,
    meetingDate: merged.meetingDate || nowIso,
    meetingTime: merged.meetingTime,
    periodStart: merged.periodStart,
    periodEnd: merged.periodEnd || merged.meetingDate || nowIso
   };
   return {
    ok: true,
    state: {
     ...state,
     context: {
      ...merged,
      frozenAt: new Date(at).toISOString(),
      frozenValues
     }
    },
    touched: {meta: true}
   };
  }
  return {
   ok: true,
   state: {...state, context: merged},
   touched: {meta: true}
  };
 },

 'slide.createFromEvent'(state, op, actor) {
  if (!canAddSlides(state, actor)) return fail('Behörighet saknas för att skapa Spotlight-slide.');
  if (state.slides.length >= 60) return fail('Max 60 slides per presentation.');
  const ev = op.event;
  if (!ev || !ev.title) return fail('Välj en händelse för Spotlight.');
  const nextNum = state.slides.length + 1 + Math.floor(Math.random() * 100);
  const id = isId(op.id) && !state.slides.some(s => s.id === op.id) ? op.id : `s_${state.seq + 1}_${nextNum}`;
  const dateText = ev.date ? `${ev.date}${ev.time ? ` · ${ev.time}` : ''}` : ev.time || 'Kommande';
  const facts = [
   {label: 'När', value: dateText},
   {label: 'Var', value: ev.location || 'Meddelas / Kontoret'},
   ...(ev.signupDeadline ? [{label: 'Sista anmälan', value: ev.signupDeadline}] : []),
   ...(ev.rsvpSummary ? [{label: 'Anmälda', value: `${ev.rsvpSummary.yes ?? 0} kommer`}] : []),
   ...(ev.subtitle ? [{label: 'Detaljer', value: ev.subtitle}] : [])
  ];
  const slide = makeSlide(
   {
    id,
    layout: 'spotlight',
    title: ev.title,
    subtitle: ev.subtitle || 'Event-spotlight',
    sectionGroup: ev.title,
    accent: '#ec4899',
    spotlight: {
     dateBadge: dateText,
     facts,
     qrUrl: ev.url || '',
     qrLabel: ev.url ? 'Scanna för mer info & anmälan' : ''
    }
   },
   id
  );
  const idx = op.afterId ? state.slides.findIndex(s => s.id === op.afterId) : -1;
  const slides = [...state.slides];
  if (idx >= 0) slides.splice(idx + 1, 0, slide);
  else slides.push(slide);
  return {
   ok: true,
   state: {
    ...state,
    slides,
    activeSlideId: op.activate === false ? state.activeSlideId : slide.id
   },
   touched: {slides: true}
  };
 },

 'deck.timer'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan styra timern.');
  const timer =
   op.timer && Number(op.timer.endsAt) > 0
    ? {
       endsAt: Number(op.timer.endsAt),
       durationMs: Number(op.timer.durationMs) || 0
      }
    : null;
  return {ok: true, state: {...state, timer}, touched: {meta: true}};
 },

 'deck.watermark'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra vattenmärke.');
  const wm = op.watermark
   ? {
      preset: ['none', 'consid', 'custom'].includes(op.watermark.preset) ? op.watermark.preset : 'none',
      text: clampText(op.watermark.text, 60),
      style: ['center', 'tile', 'corner'].includes(op.watermark.style) ? op.watermark.style : 'center',
      opacity: Math.max(0.02, Math.min(0.4, Number(op.watermark.opacity) || 0.08))
     }
   : null;
  return {
   ok: true,
   state: {...state, watermark: wm},
   touched: {meta: true}
  };
 },

 'qa.add'(state, op, actor, at) {
  if (!getDeckPermissions(state).allowQa && actor.role !== 'admin') return fail('Q&A är avstängt av facilitatorn.');
  const text = clampText(op.text, 280);
  if (!text) return fail('Skriv en fråga eller kommentar.');
  const slides = Array.isArray(state.slides) ? state.slides : [];
  const slideId = slides.some(s => s.id === op.slideId) ? op.slideId : state.activeSlideId;
  const prevQa = Array.isArray(state.qa) ? state.qa : [];
  const qa = {
   id: `qa_${(state.seq ?? 0) + 1}_${Math.floor(Math.random() * 1000)}`,
   slideId,
   authorId: actor.id,
   authorName: clampText(actor.name || 'Deltagare', 60),
   text,
   resolved: false,
   at
  };
  return {
   ok: true,
   state: {...state, qa: [...prevQa, qa].slice(-200)},
   touched: {qa: true}
  };
 },

 'qa.resolve'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan markera Q&A som besvarad.');
  const prevQa = Array.isArray(state.qa) ? state.qa : [];
  const qa = prevQa.map(item => (item.id === op.qaId ? {...item, resolved: op.resolved ?? !item.resolved} : item));
  return {ok: true, state: {...state, qa}, touched: {qa: true}};
 },

 'qa.delete'(state, op, actor) {
  const prevQa = Array.isArray(state.qa) ? state.qa : [];
  const target = prevQa.find(item => item.id === op.qaId);
  if (!target) return fail('Frågan finns inte.');
  if (actor.role !== 'admin' && target.authorId !== actor.id) return fail('Du kan bara ta bort din egen fråga.');
  return {
   ok: true,
   state: {...state, qa: prevQa.filter(item => item.id !== op.qaId)},
   touched: {qa: true}
  };
 },

 'reaction.send'(state, op, actor, at) {
  if (!getDeckPermissions(state).allowReactions && actor.role !== 'admin') return fail('Reaktioner är avstängda.');
  const allowed = ['👏', '🔥', '💡', '❤️', '🚀'];
  const emoji = allowed.includes(op.emoji) ? op.emoji : '👏';
  const slides = Array.isArray(state.slides) ? state.slides : [];
  const slideId = slides.some(s => s.id === op.slideId) ? op.slideId : state.activeSlideId;
  const prevReactions = Array.isArray(state.reactions) ? state.reactions : [];
  const rx = {
   id: `rx_${(state.seq ?? 0) + 1}_${Math.floor(Math.random() * 1000)}`,
   slideId,
   emoji,
   by: actor.id,
   at
  };
  return {
   ok: true,
   state: {...state, reactions: [...prevReactions, rx].slice(-24)},
   touched: {reactions: true}
  };
 },

 'slide.bindSource'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att koppla Source-vy.');
  const binding = createSourceBinding({
   sourceId: op.sourceId || op.sourceBinding?.sourceId,
   viewId: op.viewId || op.sourceBinding?.viewId || 'v_approved',
   mode: op.mode || op.sourceBinding?.mode || 'live',
   layout: op.layout || op.sourceBinding?.layout || 'gallery',
   limit: op.limit ?? op.sourceBinding?.limit ?? 12,
   filter: op.filter ?? op.sourceBinding?.filter ?? null,
   snapshotItems: op.snapshotItems ?? op.sourceBinding?.snapshotItems ?? []
  });
  if (!binding) return fail('Ange giltigt sourceId.');
  if (op.slideId) {
   const idx = state.slides.findIndex(s => s.id === op.slideId);
   if (idx < 0) return fail('Sliden finns inte.');
   const prev = state.slides[idx];
   const next = makeSlide(
    {
     ...prev,
     layout: op.preserveLayout ? prev.layout : 'source-view',
     ...(op.title ? {title: op.title} : {}),
     sourceBinding: binding
    },
    prev.id
   );
   return {
    ok: true,
    state: {
     ...state,
     slides: state.slides.map((s, i) => (i === idx ? next : s))
    },
    touched: {slides: true}
   };
  }
  const id = isId(op.id) && !state.slides.some(s => s.id === op.id) ? op.id : `s_${state.seq + 1}_${state.slides.length + 1}`;
  const slide = makeSlide(
   {
    id,
    layout: 'source-view',
    title: op.title || 'Live Source',
    subtitle: op.subtitle || '',
    sourceBinding: binding
   },
   id
  );
  return {
   ok: true,
   state: {
    ...state,
    slides: [...state.slides, slide],
    activeSlideId: op.activate === false ? state.activeSlideId : slide.id
   },
   touched: {slides: true}
  };
 },

 'slide.freezeSource'(state, op, actor, at) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att frysa Source-snapshot.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  if (!prev.sourceBinding) return fail('Sliden har ingen Source-koppling att frysa.');
  const action = op.action === 'unfreeze' ? 'unfreeze' : 'freeze';
  const nextBinding = action === 'unfreeze' ? unfreezeSourceBinding(prev.sourceBinding) : freezeSourceBinding(prev.sourceBinding, op.snapshotItems, actor, at);
  const slides = state.slides.map((s, i) => (i === idx ? {...s, sourceBinding: nextBinding} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.addFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att lägga till fria textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  if (curBlocks.length >= 24) return fail('Max 24 fria textblock per slide.');
  const fallbackId = `fb_${(state.seq ?? 0) + 1}_${curBlocks.length + 1}`;
  const rawBlock = op.block && typeof op.block === 'object' ? op.block : op;
  const block = sanitizeFreeBlock(rawBlock, fallbackId);
  if (curBlocks.some(b => b.id === block.id)) block.id = `${block.id}_${curBlocks.length + 1}`;
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: [...curBlocks, block]} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.updateFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att uppdatera textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const bIdx = curBlocks.findIndex(b => b.id === op.blockId);
  if (bIdx < 0) return fail('Textblocket finns inte.');
  const nextBlock = sanitizeFreeBlock(
   {
    ...curBlocks[bIdx],
    ...(op.patch || {}),
    id: curBlocks[bIdx].id,
    ...(actor?.id ? {updatedById: actor.id} : {}),
    ...(actor?.name ? {updatedByName: actor.name} : {})
   },
   curBlocks[bIdx].id
  );
  const nextBlocks = curBlocks.map((b, i) => (i === bIdx ? nextBlock : b));
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.deleteFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ta bort textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const nextBlocks = curBlocks.filter(b => b.id !== op.blockId);
  if (nextBlocks.length === curBlocks.length) return {ok: true, state, touched: {}};
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.reorderFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra lagerordning.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const action = op.action;
  if (!['forward', 'backward', 'front', 'back'].includes(action)) return fail('Ogiltig lagerordning.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const requestedIds = Array.isArray(op.blockIds) && op.blockIds.length > 0 ? op.blockIds.filter(Boolean) : op.blockId ? [op.blockId] : [];
  const existingSet = new Set(curBlocks.map(b => b.id));
  const targetIds = requestedIds.filter(id => existingSet.has(id));
  if (targetIds.length === 0) return fail('Textblocket finns inte.');
  const targetSet = new Set(targetIds);

  const ordered = curBlocks.map((b, i) => ({b, i, effZ: Number.isFinite(b.zIndex) ? b.zIndex : i})).sort((a, b) => a.effZ - b.effZ || a.i - b.i);

  let nextOrder;
  if (action === 'front') {
   nextOrder = [...ordered.filter(x => !targetSet.has(x.b.id)), ...ordered.filter(x => targetSet.has(x.b.id))];
  } else if (action === 'back') {
   nextOrder = [...ordered.filter(x => targetSet.has(x.b.id)), ...ordered.filter(x => !targetSet.has(x.b.id))];
  } else if (action === 'forward') {
   nextOrder = [...ordered];
   for (let i = nextOrder.length - 2; i >= 0; i--) {
    if (targetSet.has(nextOrder[i].b.id) && !targetSet.has(nextOrder[i + 1].b.id)) {
     [nextOrder[i], nextOrder[i + 1]] = [nextOrder[i + 1], nextOrder[i]];
    }
   }
  } else {
   nextOrder = [...ordered];
   for (let i = 1; i < nextOrder.length; i++) {
    if (targetSet.has(nextOrder[i].b.id) && !targetSet.has(nextOrder[i - 1].b.id)) {
     [nextOrder[i], nextOrder[i - 1]] = [nextOrder[i - 1], nextOrder[i]];
    }
   }
  }

  const zMap = new Map(nextOrder.map((entry, rank) => [entry.b.id, rank + 1]));
  const nextBlocks = curBlocks.map(b => sanitizeFreeBlock({...b, zIndex: zMap.get(b.id)}, b.id));
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.moveBlocks'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att flytta block.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const patchMap = new Map();
  if (Array.isArray(op.freeBlockPatches)) {
   for (const p of op.freeBlockPatches) {
    if (p && typeof p.id === 'string' && p.id) patchMap.set(p.id, p);
   }
  }
  const nextBlocks =
   patchMap.size > 0
    ? curBlocks.map(b => {
       const p = patchMap.get(b.id);
       if (!p) return b;
       return sanitizeFreeBlock(
        {
         ...b,
         ...(p.x !== undefined ? {x: p.x} : {}),
         ...(p.y !== undefined ? {y: p.y} : {}),
         id: b.id,
         ...(actor?.id ? {updatedById: actor.id} : {}),
         ...(actor?.name ? {updatedByName: actor.name} : {})
        },
        b.id
       );
      })
    : curBlocks;
  const hasOffsetsPatch = op.offsetsPatch && typeof op.offsetsPatch === 'object' && !Array.isArray(op.offsetsPatch);
  const nextOffsets = hasOffsetsPatch ? sanitizeOffsets({...(prev.offsets ?? {}), ...op.offsetsPatch}) : prev.offsets;
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks, offsets: nextOffsets} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.deleteBlocks'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ta bort block.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const ids = new Set(Array.isArray(op.blockIds) ? op.blockIds.filter(Boolean) : op.blockId ? [op.blockId] : []);
  if (ids.size === 0) return {ok: true, state, touched: {}};
  const nextBlocks = curBlocks.filter(b => !ids.has(b.id));
  if (nextBlocks.length === curBlocks.length) return {ok: true, state, touched: {}};
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.duplicateFreeBlocks'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att duplicera textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const idSet = new Set(Array.isArray(op.blockIds) ? op.blockIds.filter(Boolean) : op.blockId ? [op.blockId] : []);
  const sources = curBlocks.filter(b => idSet.has(b.id));
  if (sources.length === 0) return fail('Välj minst ett textblock att duplicera.');
  if (curBlocks.length + sources.length > 24) return fail('Max 24 fria textblock per slide.');

  const hasNum = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
  const dx = hasNum(op.dx) ? Number(op.dx) : 3;
  const dy = hasNum(op.dy) ? Number(op.dy) : 4;
  const usedIds = new Set(curBlocks.map(b => b.id));
  const hasZ = curBlocks.some(b => Number.isFinite(b.zIndex));
  const maxZ = curBlocks.reduce((m, b, i) => Math.max(m, Number.isFinite(b.zIndex) ? b.zIndex : i + 1), 0);

  const clampOnly = op.clampOnly === true;

  const clones = sources.map((b, i) => {
   let candidate = `fb_${(state.seq ?? 0) + 1}_${curBlocks.length + i + 1}`;
   let salt = 1;
   while (usedIds.has(candidate)) {
    candidate = `fb_${(state.seq ?? 0) + 1}_${curBlocks.length + i + 1}_${salt++}`;
   }
   usedIds.add(candidate);
   const rawX = clampOnly || (b.x + dx <= 92 && b.x + dx >= 0) ? b.x + dx : b.x - dx;
   const rawY = clampOnly || (b.y + dy <= 90 && b.y + dy >= 0) ? b.y + dy : b.y - dy;
   return sanitizeFreeBlock(
    {
     ...b,
     id: candidate,
     ...(typeof b.text === 'string' ? {text: regenerateLiveWidgetIdsInText(b.text)} : {}),
     ...(typeof b.title === 'string' ? {title: regenerateLiveWidgetIdsInText(b.title)} : {}),
     x: Math.max(0, Math.min(92, rawX)),
     y: Math.max(0, Math.min(90, rawY)),
     ...(hasZ ? {zIndex: Math.min(999, maxZ + i + 1)} : {}),
     ...(actor?.id ? {updatedById: actor.id} : {}),
     ...(actor?.name ? {updatedByName: actor.name} : {})
    },
    candidate
   );
  });

  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: [...curBlocks, ...clones]} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'widget.update'(state, op, actor, at) {
  const isLockedOrFrozen = Boolean(state?.locked || state?.frozen || state?.closedAt || state?.context?.frozenAt);
  const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
  const isViewer = actor?.role === 'viewer';
  const canEdit = actor?.role === 'admin' || (!isLockedOrFrozen && !isGuest && !isViewer && canEditSlides(state, actor));
  const allowGuestPoll = canVoteInLiveWidgets(state, actor);
  const prevWidgets = state?.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
  const res = applyLiveWidgetUpdate(prevWidgets, op, actor, at, {canEdit, allowGuestPoll, participants: []});
  if (!res.ok) return fail(res.error);
  return {ok: true, state: {...state, liveWidgets: res.state}, touched: {widgets: true}};
 }
};

function handleDeckMetaOp(state, op, actor, at) {
 if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte ändra metadata.');
 const rawTid = String(op.targetId ?? '');
 let slideId = op.slideId || state.activeSlideId;
 let blockId = op.blockId || null;
 if (rawTid.startsWith('block:')) {
  const parts = rawTid.split(':');
  if (parts[1]) slideId = parts[1];
  if (parts[2]) blockId = parts[2];
 } else if (rawTid.startsWith('slide:')) {
  slideId = rawTid.slice(6) || slideId;
 }
 const slides = Array.isArray(state.slides) ? state.slides : [];
 const idx = slides.findIndex(s => s.id === slideId);
 if (idx < 0) return fail('Sliden finns inte.');
 const slide = slides[idx];
 if (op.type === 'meta:setIcon' && !canEditSlides(state, actor)) {
  return fail('Behörighet saknas för att ändra ikon.');
 }
 if (blockId) {
  const curBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
  const bIdx = curBlocks.findIndex(b => b.id === blockId);
  if (bIdx < 0) return fail('Textblocket finns inte.');
  const res = applyMetaOpToEntity(curBlocks[bIdx], op, actor, at);
  if (!res.changed) return {ok: true, state, touched: {}};
  const nextBlocks = curBlocks.map((b, i) => (i === bIdx ? res.entity : b));
  const nextSlides = slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides: nextSlides}, touched: {slides: true}};
 }
 const res = applyMetaOpToEntity(slide, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 const nextSlides = slides.map((s, i) => (i === idx ? res.entity : s));
 return {ok: true, state: {...state, slides: nextSlides}, touched: {slides: true}};
}

for (const metaOpType of ITEM_META_OP_TYPES) {
 DECK_OPS[metaOpType] = handleDeckMetaOp;
}

const normalizeEmbedTool = val => {
 const s = String(val ?? '')
  .trim()
  .toLowerCase();
 if (s === 'pulse') return 'pulse';
 if (s === 'mindmap' || s === 'mm') return 'mindmap';
 if (s === 'whiteboard' || s === 'wb' || s === 'board') return 'whiteboard';
 if (s === 'ark') return 'ark';
 return '';
};

const inferToolFromRoomId = id => {
 const s = String(id ?? '').toLowerCase();
 if (s.startsWith('p_')) return 'pulse';
 if (s.startsWith('m_') || s.startsWith('mm_')) return 'mindmap';
 if (s.startsWith('b_') || s.startsWith('wb_')) return 'whiteboard';
 if (s.startsWith('a_') || s.startsWith('ark_')) return 'ark';
 return '';
};

/**
 * Tolkar rums-ID, relativ sökväg, query-sträng eller fullständig länk för inbäddat verktyg.
 * Returnerar `{ok: true, roomId, tool}` eller `{ok: false, error}`.
 */
export function parseEmbedRoomInput(raw, _depth = 0) {
 if (typeof raw !== 'string') return fail('Ange ett rums-ID eller en länk.');
 const trimmed = raw.trim();
 if (!trimmed) return fail('Ange ett rums-ID eller en länk.');
 if (/\s/.test(trimmed)) return fail('Ogiltigt rums-ID eller länk (får inte innehålla mellanslag).');

 let decoded = trimmed;
 try {
  decoded = decodeURIComponent(trimmed);
 } catch {
  return fail('Ogiltig teckenkodning i länken.');
 }
 if (trimmed.includes('..') || decoded.includes('..') || trimmed.includes('\\') || decoded.includes('\\')) {
  return fail('Ogiltig sökväg i rums-ID eller länk.');
 }
 const qIdx = trimmed.indexOf('?');
 const beforeQuery = qIdx >= 0 ? trimmed.slice(0, qIdx) : trimmed;
 if (beforeQuery.includes(':') && !/^https?:\/\//i.test(trimmed)) {
  return fail('Ogiltigt format för rums-ID eller länk.');
 }

 if (trimmed.startsWith('?') || (!trimmed.includes('/') && !trimmed.includes('://') && trimmed.includes('='))) {
  const params = new URLSearchParams(trimmed.startsWith('?') ? trimmed.slice(1) : trimmed);
  const roomFromRoom = params.get('roomId') || params.get('room') || '';
  const roomFromBoard = params.get('board') || '';
  const candidate = roomFromRoom || roomFromBoard;
  if (!isEmbedRoomId(candidate)) return fail('Kunde inte hitta ett giltigt rums-ID i parametrarna.');
  const toolHint = normalizeEmbedTool(params.get('tool'));
  const tool = toolHint || inferToolFromRoomId(candidate) || (!roomFromRoom && roomFromBoard ? 'whiteboard' : '');
  return {ok: true, roomId: candidate, tool};
 }

 if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('//') || trimmed.includes('/')) {
  let url;
  try {
   const urlStr = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith('//')
      ? `https:${trimmed}`
      : trimmed.startsWith('/')
        ? `https://emergens.local${trimmed}`
        : `https://emergens.local/${trimmed}`;
   url = new URL(urlStr);
  } catch {
   return fail('Ogiltig länk.');
  }

  const roomFromRoom = url.searchParams.get('roomId') || url.searchParams.get('room') || '';
  const roomFromBoard = url.searchParams.get('board') || '';
  const roomFromQuery = roomFromRoom || roomFromBoard;
  const toolHint = normalizeEmbedTool(url.searchParams.get('tool'));

  const segs = url.pathname.split('/').filter(Boolean);
  let roomFromPath = '';
  let pathTool = '';
  for (let i = 0; i < segs.length; i++) {
   if (segs[i] === 'c' && segs[i + 1] === 'r' && segs[i + 2]) {
    const seg = segs[i + 2];
    if (!RESERVED_EMBED_PATH_SEGMENTS.has(seg.toLowerCase())) {
     roomFromPath = seg;
     break;
    }
   }
  }
  if (!roomFromPath) {
   for (let i = 0; i < segs.length; i++) {
    const t = normalizeEmbedTool(segs[i]);
    if (t) {
     pathTool = t;
     const nextSeg = segs[i + 1];
     if (nextSeg && !RESERVED_EMBED_PATH_SEGMENTS.has(nextSeg.toLowerCase())) {
      roomFromPath = nextSeg;
      break;
     }
    }
   }
  }
  if (!roomFromPath) {
   for (let i = 0; i < segs.length; i++) {
    if ((segs[i] === 'r' || segs[i] === 'room' || segs[i] === 'board') && segs[i + 1]) {
     const nextSeg = segs[i + 1];
     if (!RESERVED_EMBED_PATH_SEGMENTS.has(nextSeg.toLowerCase())) {
      roomFromPath = nextSeg;
      if (segs[i] === 'board' && !pathTool) pathTool = 'whiteboard';
      break;
     }
    }
   }
  }

  const candidate = roomFromQuery || roomFromPath;
  if (!candidate && _depth === 0 && url.hash && (url.hash.startsWith('#/') || url.hash.startsWith('#?'))) {
   return parseEmbedRoomInput(url.hash.slice(1), 1);
  }
  if (!isEmbedRoomId(candidate)) return fail('Kunde inte hitta ett giltigt rums-ID i länken.');
  const tool = toolHint || pathTool || inferToolFromRoomId(candidate) || (!roomFromRoom && roomFromBoard ? 'whiteboard' : '');
  return {ok: true, roomId: candidate, tool};
 }

 if (!isEmbedRoomId(trimmed)) return fail('Ogiltigt rums-ID. Använd endast bokstäver, siffror, _ och -.');
 return {ok: true, roomId: trimmed, tool: inferToolFromRoomId(trimmed)};
}

export function applyDeckOp(state, op, actor, at = Date.now()) {
 const fn = DECK_OPS[op?.type];
 if (!fn) return fail(`Okänd deck-operation: ${op?.type}`);
 const res = fn(state, op, actor ?? {id: 'anon', name: 'Deltagare', role: 'guest'}, at);
 if (!res.ok) return res;
 return {
  ok: true,
  state: {...res.state, seq: (state.seq ?? 0) + 1},
  touched: res.touched
 };
}

export function projectDeck(state, actor) {
 const isAdmin = actor?.role === 'admin';
 const liveWidgets = state?.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
 return {
  ...state,
  liveWidgets,
  slides: (Array.isArray(state.slides) ? state.slides : []).map(s => {
   if (isAdmin) return s;
   const out = {...s, notes: ''};
   if (s.hidden && out.meta) {
    const stripped = stripItemMetaForRedacted(out.meta);
    if (stripped === undefined) delete out.meta;
    else out.meta = stripped;
   }
   return out;
  }),
  qa: Array.isArray(state.qa) ? state.qa : [],
  reactions: Array.isArray(state.reactions) ? state.reactions : []
 };
}

export function applyDeckPatch(state, patch) {
 if (!patch || typeof patch !== 'object') return state;
 if (patch.full) return patch.full;
 return {...state, ...patch};
}
