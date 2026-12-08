// Mallar och initialtillstånd för Studio | Deck.

import {createBaseDocMeta} from '../protocol/modelPrimitives.mjs';
import {getHostAdapter} from '../suite/hostAdapter.mjs';
import {makeSlide} from './modelSlide.mjs';
import {clampText} from './modelState.mjs';
import {getDeckContext, getDeckMaster, toIsoDateStockholm} from './modelTokens.mjs';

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
  liveWidgets: {},
  dataSources: [],
  accessScope: ''
 };
}
