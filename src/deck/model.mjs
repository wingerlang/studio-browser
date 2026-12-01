// Datamodell för Studio | Deck: interaktiv presentation i realtid med instant-redigering, stegvis avslöjande, live-förflyttningar och granulär behörighetsstyrning.

import {createSourceBinding, freezeSourceBinding, unfreezeSourceBinding} from '../protocol/contract.mjs';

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
const fail = error => ({ok: false, error});

export const DECK_LAYOUTS = ['title', 'bullets', 'split', 'quote', 'embed', 'toc', 'upcoming', 'spotlight', 'qa-live', 'kpi-digest', 'source-view'];
export const DECK_TRANSITIONS = ['slide', 'fade', 'zoom', 'rotate', 'pixelate', 'flip', 'none'];
export const DECK_REVEAL_MODES = ['all', 'top-down', 'pop', 'unblur', 'slide-up', 'zoom-in', 'typewriter'];
export const DECK_FONTS = ['consid', 'sans', 'serif', 'mono'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const capitalize = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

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
      officeName: clampText(c.frozenValues.officeName, 80),
      meetingDate: ISO_DATE_RE.test(String(c.frozenValues.meetingDate || '')) ? c.frozenValues.meetingDate : '',
      meetingTime: clampText(c.frozenValues.meetingTime, 20),
      periodStart: ISO_DATE_RE.test(String(c.frozenValues.periodStart || '')) ? c.frozenValues.periodStart : '',
      periodEnd: ISO_DATE_RE.test(String(c.frozenValues.periodEnd || '')) ? c.frozenValues.periodEnd : ''
     }
   : null;
 return {
  officeName: clampText(c.officeName || fallbackOfficeName, 80),
  meetingDate: ISO_DATE_RE.test(String(c.meetingDate || '')) ? c.meetingDate : '',
  meetingTime: clampText(c.meetingTime, 20),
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
 if (!str.includes('{{')) return str;
 const ctx = getDeckContext(stateOrContext, opts.fallbackOfficeName || '');
 const active = ctx.frozenAt && ctx.frozenValues ? ctx.frozenValues : ctx;
 const todayIso = active.nowIso || toIsoDateStockholm(opts.nowDate ?? new Date());
 const meetingIso = active.meetingDate || todayIso;
 const periodEndIso = active.periodEnd || meetingIso;
 const periodStartIso = active.periodStart || '';
 const office = active.officeName || clampText(opts.fallbackOfficeName || 'Consid', 80);

 return str.replace(/\{\{\s*([a-zA-Z0-9_.:-]+)\s*\}\}/g, (match, rawKey) => {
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
  return match;
 });
}

export function computeAutoToc(state, {tocSlideId = null, fallbackOfficeName = '', nowDate} = {}) {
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

export function getDeckMaster(state) {
 const m = state?.master || {};
 return {
  header: String(m.header ?? ''),
  footer: String(m.footer ?? ''),
  leftZone: String(m.leftZone ?? ''),
  rightZone: String(m.rightZone ?? ''),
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
    title: 'Consid {{office.name}} · Månadsmöte',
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
      label: 'Consid omsättning',
      delta: 'Månadsrekord',
      source: 'Fredagsmejlet'
     },
     {
      value: '12,2 MSEK',
      label: 'Region C3',
      delta: 'All-time high',
      source: 'Månadsrapport'
     },
     {
      value: '{{office.name}}',
      label: 'Kontorspuls',
      delta: 'Synkad',
      source: 'C3'
     }
    ],
    body: '- Nyckeltal & höjdpunkter från fredagsmejlet och C3\n- Ekonomi- och marknadsläge inför kommande månad',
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
    subtitle: 'Levande aggregat från C3 & Outlook',
    ownerName: 'Kontoret',
    estimatedMinutes: 4,
    accent: '#38bdf8',
    dataBinding: {
     source: 'c3_upcoming_events',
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
  source: clampText(raw.source || 'c3_upcoming_events', 64) || 'c3_upcoming_events',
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
  imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl.slice(0, 400) : ''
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

function makeSlide(raw = {}, fallbackId = 's_1') {
 const layout = DECK_LAYOUTS.includes(raw.layout) ? raw.layout : 'bullets';
 const transition = DECK_TRANSITIONS.includes(raw.transition) ? raw.transition : 'slide';
 const revealMode = DECK_REVEAL_MODES.includes(raw.revealMode) ? raw.revealMode : 'all';
 const includeInToc = raw.includeInToc === true || raw.includeInToc === false ? raw.includeInToc : 'auto';
 const estMins =
  raw.estimatedMinutes !== null && raw.estimatedMinutes !== undefined && raw.estimatedMinutes !== ''
   ? Math.max(0, Math.min(240, Math.round(Number(raw.estimatedMinutes) || 0)))
   : null;
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  layout,
  transition,
  revealMode,
  revealStep: Math.max(0, Math.min(30, Math.round(Number(raw.revealStep) || 0))),
  blockEffects: sanitizeBlockEffects(raw.blockEffects),
  stageSize: sanitizeStageSize(raw.stageSize),
  offsets: sanitizeOffsets(raw.offsets),
  title: clampText(raw.title, 140) || 'Ny slide',
  subtitle: clampText(raw.subtitle, 240),
  body: clampMultiline(raw.body, 2000),
  leftTitle: clampText(raw.leftTitle, 100),
  leftBody: clampMultiline(raw.leftBody, 1000),
  rightTitle: clampText(raw.rightTitle, 100),
  rightBody: clampMultiline(raw.rightBody, 1000),
  quoteAuthor: clampText(raw.quoteAuthor, 100),
  embedTool: ['pulse', 'mindmap', 'whiteboard', 'ark'].includes(raw.embedTool) ? raw.embedTool : 'pulse',
  embedRoomId: clampText(raw.embedRoomId, 80),
  accent: /^#[0-9a-fA-F]{6}$/.test(String(raw.accent ?? '')) ? raw.accent : '#38bdf8',
  notes: clampMultiline(raw.notes, 2000),
  includeInToc,
  tocTitle: clampText(raw.tocTitle, 120),
  sectionGroup: clampText(raw.sectionGroup, 80),
  ownerName: clampText(raw.ownerName, 60),
  estimatedMinutes: estMins,
  hidden: Boolean(raw.hidden),
  showTocProgress: Boolean(raw.showTocProgress),
  ...(raw.dataBinding ? {dataBinding: sanitizeDataBinding(raw.dataBinding)} : layout === 'upcoming' ? {dataBinding: sanitizeDataBinding({})} : {}),
  ...(raw.spotlight ? {spotlight: sanitizeSpotlight(raw.spotlight)} : layout === 'spotlight' ? {spotlight: sanitizeSpotlight({})} : {}),
  ...(raw.qaConfig ? {qaConfig: sanitizeQaConfig(raw.qaConfig)} : layout === 'qa-live' ? {qaConfig: sanitizeQaConfig({})} : {}),
  ...(Array.isArray(raw.kpis) && raw.kpis.length ? {kpis: sanitizeKpis(raw.kpis)} : layout === 'kpi-digest' ? {kpis: []} : {}),
  ...(raw.sourceBinding ? {sourceBinding: createSourceBinding(raw.sourceBinding)} : {}),
  ...(raw.liveRef ? {liveRef: sanitizeLiveRef(raw.liveRef)} : {})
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
 officeName = '',
 meetingDate = '',
 periodStart = ''
} = {}) {
 const tpl = DECK_TEMPLATES[template] ?? DECK_TEMPLATES.blank;
 const slides = tpl.slides.map((s, idx) => makeSlide(s, `s_${idx + 1}`));
 return {
  kind: 'deck',
  id,
  title: clampText(title, 120) || 'Concept | Deck',
  createdAt,
  seq: 0,
  theme: 'space',
  surface: 'nebula',
  followOnly: false,
  context: getDeckContext({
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
  watermark: null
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
    blockEffects: mergedBlockEffects,
    id: prev.id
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
  const next = {
   header: op.header !== undefined ? clampText(op.header, 140) : cur.header,
   footer: op.footer !== undefined ? clampText(op.footer, 140) : cur.footer,
   leftZone: op.leftZone !== undefined ? clampText(op.leftZone, 80) : cur.leftZone,
   rightZone: op.rightZone !== undefined ? clampText(op.rightZone, 80) : cur.rightZone,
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
    activeSlideId: snap.activeSlideId ?? state.activeSlideId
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
  const slideId = state.slides.some(s => s.id === op.slideId) ? op.slideId : state.activeSlideId;
  const qa = {
   id: `qa_${state.seq + 1}_${Math.floor(Math.random() * 1000)}`,
   slideId,
   authorId: actor.id,
   authorName: clampText(actor.name || 'Deltagare', 60),
   text,
   resolved: false,
   at
  };
  return {
   ok: true,
   state: {...state, qa: [...state.qa, qa].slice(-200)},
   touched: {qa: true}
  };
 },

 'qa.resolve'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan markera Q&A som besvarad.');
  const qa = state.qa.map(item => (item.id === op.qaId ? {...item, resolved: op.resolved ?? !item.resolved} : item));
  return {ok: true, state: {...state, qa}, touched: {qa: true}};
 },

 'qa.delete'(state, op, actor) {
  const target = state.qa.find(item => item.id === op.qaId);
  if (!target) return fail('Frågan finns inte.');
  if (actor.role !== 'admin' && target.authorId !== actor.id) return fail('Du kan bara ta bort din egen fråga.');
  return {
   ok: true,
   state: {...state, qa: state.qa.filter(item => item.id !== op.qaId)},
   touched: {qa: true}
  };
 },

 'reaction.send'(state, op, actor, at) {
  if (!getDeckPermissions(state).allowReactions && actor.role !== 'admin') return fail('Reaktioner är avstängda.');
  const allowed = ['👏', '🔥', '💡', '❤️', '🚀'];
  const emoji = allowed.includes(op.emoji) ? op.emoji : '👏';
  const slideId = state.slides.some(s => s.id === op.slideId) ? op.slideId : state.activeSlideId;
  const rx = {
   id: `rx_${state.seq + 1}_${Math.floor(Math.random() * 1000)}`,
   slideId,
   emoji,
   by: actor.id,
   at
  };
  return {
   ok: true,
   state: {...state, reactions: [...state.reactions, rx].slice(-24)},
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
 }
};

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
 return {
  ...state,
  slides: (state.slides ?? []).map(s => (isAdmin ? s : {...s, notes: ''}))
 };
}

export function applyDeckPatch(state, patch) {
 if (!patch || typeof patch !== 'object') return state;
 if (patch.full) return patch.full;
 return {...state, ...patch};
}
