// Kontext, dynamiska tokens, auto-agenda, tema-master och auto-status för Studio | Deck.

import {resolveBuiltinConst} from '../protocol/graph.mjs';
import {getHostAdapter} from '../suite/hostAdapter.mjs';
import {parsePomodoroToken, parseStopwatchToken, renderLiveWidgetsToPlainText} from '../suite/liveWidgets.mjs';
import {resolveDataSourceToken} from './dataSources.mjs';
import {
 DECK_FONTS,
 DECK_SLIDE_NUMBER_MODES,
 DECK_SLIDE_NUMBER_POSITIONS,
 DECK_ZONE_ALIGNS,
 DECK_ZONE_ORIENTATIONS,
 DYNAMIC_EXPR_RE,
 ISO_DATE_RE,
 capitalize,
 clampOffset,
 clampRotation,
 clampText
} from './modelState.mjs';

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
  out = out.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, rawKey) => {
   const key = String(rawKey).trim();
   if (/^data:/i.test(key)) {
    const resolvedData = resolveDataSourceToken(stateOrContext, key);
    if (resolvedData !== null) return resolvedData;
   }
   if (!/^[@a-zA-ZåäöÅÄÖ0-9_.:-]+$/.test(key)) return match;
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
  const baseTitle = resolveDeckTokens(
   groupName || rawTitle,
   {context: ctx},
   {
    fallbackOfficeName,
    nowDate,
    slideNumber: idx + 1,
    slideTotal: slides.length,
    sectionName: groupName
   }
  )
   .replace(/\[\[ref:entra:[^|\]]+\|(?!view=)([^|\]]+)(?:\|view=[^\]]*)?\]\]/gi, '$1')
   .replace(/\[\[ref:entra:([^|\]]+)(?:\|view=[^\]]*)?\]\]/gi, '@$1')
   .replace(/\[\[ref:(?:konst|const|ark):[^|\]]+\|([^\]]+)\]\]/g, '$1')
   .replace(/\[\[link:[^|\]]+\|([^\]]+)\]\]/g, '$1');
  let resolvedTitle = renderLiveWidgetsToPlainText(baseTitle, {liveWidgets: state?.liveWidgets || {}});
  if ((parseStopwatchToken(baseTitle) || /\{\{\s*(?:tidtagning|stopwatch)\b/i.test(baseTitle)) && !resolvedTitle.includes('⏱')) {
   resolvedTitle = `⏱ ${resolvedTitle}`;
  }
  if ((parsePomodoroToken(baseTitle) || /\{\{\s*pomodoro\b/i.test(baseTitle)) && !resolvedTitle.includes('🍅')) {
   resolvedTitle = `🍅 ${resolvedTitle}`;
  }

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

export function sanitizeZoneConfig(raw, defaults = {}) {
 const z = raw && typeof raw === 'object' ? raw : {};
 const defAlign = DECK_ZONE_ALIGNS.includes(defaults.align) ? defaults.align : 'left';
 const defOrient = DECK_ZONE_ORIENTATIONS.includes(defaults.orientation) ? defaults.orientation : 'horizontal';
 const maxX = Number(defaults.maxX) || 200;
 const maxY = Number(defaults.maxY) || 160;
 return {
  align: DECK_ZONE_ALIGNS.includes(z.align) ? z.align : defAlign,
  orientation: DECK_ZONE_ORIENTATIONS.includes(z.orientation) ? z.orientation : defOrient,
  rotation: clampRotation(z.rotation, defaults.rotation ?? 0),
  offsetX: clampOffset(z.offsetX, -maxX, maxX, 0),
  offsetY: clampOffset(z.offsetY, -maxY, maxY, 0)
 };
}

export function sanitizeSlideNumber(raw) {
 const n = raw && typeof raw === 'object' ? raw : {};
 return {
  mode: DECK_SLIDE_NUMBER_MODES.includes(n.mode) ? n.mode : 'off',
  position: DECK_SLIDE_NUMBER_POSITIONS.includes(n.position) ? n.position : 'bottom-right',
  orientation: DECK_ZONE_ORIENTATIONS.includes(n.orientation) ? n.orientation : 'horizontal',
  rotation: clampRotation(n.rotation, 0),
  offsetX: clampOffset(n.offsetX, -900, 900, 0),
  offsetY: clampOffset(n.offsetY, -600, 600, 0)
 };
}

export function sanitizeMasterStamp(raw) {
 const s = raw && typeof raw === 'object' ? raw : {};
 return {
  text: clampText(s.text, 120),
  style: ['frame', 'pill', 'minimal'].includes(s.style) ? s.style : 'frame',
  position: ['bottom-left', 'bottom-right', 'top-left', 'top-right'].includes(s.position) ? s.position : 'bottom-left',
  offsetX: clampOffset(s.offsetX, -900, 900, 0),
  offsetY: clampOffset(s.offsetY, -600, 600, 0),
  rotation: clampRotation(s.rotation, 0)
 };
}

export function getDeckMaster(state) {
 const m = state?.master || {};
 const rawZones = m.zones && typeof m.zones === 'object' ? m.zones : {};
 return {
  header: String(m.header ?? ''),
  headerRight: String(m.headerRight ?? ''),
  footer: String(m.footer ?? ''),
  footerCenter: String(m.footerCenter ?? ''),
  footerRight: String(m.footerRight ?? ''),
  leftZone: String(m.leftZone ?? ''),
  rightZone: String(m.rightZone ?? ''),
  showDeckTitleInFooter: Boolean(m.showDeckTitleInFooter),
  stamp: sanitizeMasterStamp(m.stamp),
  slideNumber: sanitizeSlideNumber(m.slideNumber),
  zones: {
   header: sanitizeZoneConfig(rawZones.header, {align: 'left', maxX: 900, maxY: 600}),
   headerRight: sanitizeZoneConfig(rawZones.headerRight, {align: 'right', maxX: 900, maxY: 600}),
   footer: sanitizeZoneConfig(rawZones.footer, {align: 'left', maxX: 900, maxY: 600}),
   footerCenter: sanitizeZoneConfig(rawZones.footerCenter, {align: 'center', maxX: 900, maxY: 600}),
   footerRight: sanitizeZoneConfig(rawZones.footerRight, {align: 'right', maxX: 900, maxY: 600}),
   leftZone: sanitizeZoneConfig(rawZones.leftZone, {align: 'center', maxX: 900, maxY: 600}),
   rightZone: sanitizeZoneConfig(rawZones.rightZone, {align: 'center', maxX: 900, maxY: 600}),
   content: sanitizeZoneConfig(rawZones.content, {align: 'left', maxX: 200, maxY: 160})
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
 if (slide.dataSourceId && slide.dataView?.mode && slide.dataView.mode !== 'none') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'dataset',
   label: 'Datakälla',
   title: 'Visar data från slide-baksidans datakälla — klicka här för att vända eller ändra'
  };
 }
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
   label: 'Live-källa',
   title: 'Uppdateras automatiskt från Concept | Source'
  };
 }
 if (slide.layout === 'toc') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'toc',
   label: 'Auto-agenda',
   title: 'Agendan byggs automatiskt från övriga slides (klicka för att byta/ta bort)'
  };
 }
 if (slide.layout === 'upcoming') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'upcoming',
   label: 'Synkad',
   title: 'Hämtar och synkar kommande händelser automatiskt (klicka för alternativ)'
  };
 }
 if (slide.layout === 'qa-live') {
  return {
   isAuto: true,
   frozen: false,
   kind: 'qa-live',
   label: 'Live Q&A',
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
   label: 'Live-länk',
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
   label: 'Live-tokens',
   title: 'Innehåller dynamiska värden ({{...}}) som uppdateras automatiskt'
  };
 }
 return null;
}
