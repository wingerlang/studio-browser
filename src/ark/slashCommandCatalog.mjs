// Katalog och gemensamma text-/svars-hjälpare för `/`-snabbkommandon i Concept | Ark.

import {LIVE_WIDGET_CATALOG} from '../suite/liveWidgets.mjs';

export function foldSv(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
}

export function buildArgResult({commandId, arg, header, canExecute = false, previewSummary = null, replaceStart, replaceEnd, items}) {
 return {
  mode: 'slash-arg',
  commandId,
  arg,
  header,
  canExecute,
  previewSummary,
  replaceStart,
  replaceEnd,
  items
 };
}

export const ARK_SLASH_COMMANDS = Object.freeze([
 {
  id: 'valuta',
  trigger: '/valuta',
  icon: '💰',
  label: 'Valuta (SEK)',
  category: 'Format',
  desc: 'Formatera kolumnen som valuta (SEK) med bevarat cellvärde',
  aliases: ['kr', 'sek', 'currency', 'pengar'],
  syntax: '/valuta [tal]'
 },
 {
  id: 'procent',
  trigger: '/procent',
  icon: '％',
  label: 'Procent',
  category: 'Format',
  desc: 'Formatera kolumnen som procent (%)',
  aliases: ['pct', '%', 'percent', 'marginal'],
  syntax: '/procent [värde]'
 },
 {
  id: 'datum',
  trigger: '/datum',
  icon: '📅',
  label: 'Datum',
  category: 'Format',
  desc: 'Sätt kolumntyp Datum (infogar dagens datum om cellen är tom)',
  aliases: ['date', 'idag', 'dag'],
  syntax: '/datum [ÅÅÅÅ-MM-DD]'
 },
 {
  id: 'ja-nej',
  trigger: '/ja-nej',
  icon: '☑',
  label: 'Kryssruta (Ja/Nej)',
  category: 'Format',
  desc: 'Gör cell/kolumn till interaktiv kryssruta',
  aliases: ['check', 'kryssruta', 'checkbox', 'toggle', 'jane'],
  syntax: '/ja-nej [ja|nej]'
 },
 {
  id: 'stapel',
  trigger: '/stapel',
  icon: '📊',
  label: 'Datastapel',
  category: 'Format',
  desc: 'Växla inline datastaplar i kolumnen',
  aliases: ['databar', 'bar', 'staplar'],
  syntax: '/stapel'
 },
 {
  id: 'person',
  trigger: '/person',
  icon: '👤',
  label: 'Person / @Ansvarig',
  category: 'Format',
  desc: 'Sätt kolumntyp Person och infoga @person från Entra',
  aliases: ['ägare', 'agare', 'owner', 'entra'],
  syntax: '/person [@namn]'
 },
 {
  id: 'hamta',
  trigger: '/hämta',
  icon: '✦',
  label: 'Hämta data (Magic Finder)',
  category: 'Data',
  desc: 'Öppna Magic Finder för att länka Ark, Source eller KPI',
  aliases: ['hamta', 'source', 'finder', 'infoga', 'link'],
  syntax: '/hämta'
 },
 {
  id: 'konstant',
  trigger: '/konstant',
  icon: '◈',
  label: 'Delad konstant (@konst)',
  category: 'Data',
  desc: 'Infoga delad organisationskonstant som =@konst.<nyckel>',
  aliases: ['konst', 'const'],
  syntax: '/konstant [nyckel]'
 },
 {
  id: 'simulera',
  trigger: '/simulera',
  icon: '🎚',
  label: 'Live Simulera',
  category: 'Verktyg',
  desc: 'Öppna Vad-händer-om-reglage på cellen (eller /simulera widget)',
  aliases: ['whatif', 'slider', 'reglage'],
  syntax: '/simulera [widget]'
 },
 {
  id: 'malsok',
  trigger: '/målsök',
  icon: '🎯',
  label: 'Målsök (Goal Seek)',
  category: 'Verktyg',
  desc: 'Räkna baklänges till önskat resultat i aktiv formelcell',
  aliases: ['malsok', 'goalseek', 'goal', 'mal'],
  syntax: '/målsök [målvärde]'
 },
 {
  id: 'scenario',
  trigger: '/scenario',
  icon: '◈',
  label: 'Scenario-snapshot',
  category: 'Verktyg',
  desc: 'Spara eller växla scenario (t.ex. /scenario Optimistisk)',
  aliases: ['sc', 'bas', 'kris', 'optimistisk'],
  syntax: '/scenario [namn]'
 },
 {
  id: 'kpi',
  trigger: '/kpi',
  icon: '★',
  label: 'Markera som KPI',
  category: 'Format',
  desc: 'Gör aktiv cell till live KPI-kort för Deck & Finder',
  aliases: ['nyckeltal', 'stjarna'],
  syntax: '/kpi [etikett]'
 },
 {
  id: 'fargregel',
  trigger: '/färgregel',
  icon: '🎨',
  label: 'Regelbaserad färgsättning',
  category: 'Format',
  desc: 'Färga celler automatiskt efter villkor (t.ex. > 0, < 0, tom)',
  aliases: ['regel', 'villkor', 'conditional', 'fargregel'],
  syntax: '/färgregel'
 },
 {
  id: 'frys',
  trigger: '/frys',
  icon: '❄️',
  label: 'Frys rader',
  category: 'Vy',
  desc: 'Frys rader överst så de alltid syns när du scrollar (/frys 0 låser upp)',
  aliases: ['freeze', 'las', 'rad'],
  syntax: '/frys [antal rader]'
 },
 {
  id: 'skicka',
  trigger: '/skicka',
  icon: '↗',
  label: 'Skicka till… (Deck, Board, Notes)',
  category: 'Dela',
  desc: 'Grupperad meny för att skicka markerat område eller KPI',
  aliases: ['send'],
  syntax: '/skicka [deck|board|notes]'
 },
 {
  id: 'skicka-board',
  trigger: '/skicka-board',
  icon: '↗',
  label: 'Skicka till Board',
  category: 'Dela',
  desc: 'Skicka markerat område eller KPI direkt till Concept | Board',
  aliases: ['board', 'tavla'],
  syntax: '/skicka-board'
 },
 {
  id: 'skicka-deck',
  trigger: '/skicka-deck',
  icon: '↗',
  label: 'Skicka till Deck',
  category: 'Dela',
  desc: 'Skicka markerat område eller KPI direkt till Concept | Deck',
  aliases: ['deck', 'slides', 'presentation'],
  syntax: '/skicka-deck'
 },
 {
  id: 'tabell',
  trigger: '/tabell',
  icon: '⊞',
  label: 'Skapa sökbar tabell',
  category: 'Data',
  desc: 'Konvertera markeringen (eller datablocket) till en sök- och sorteringsbar tabell',
  aliases: ['table', 'sortera', 'filter'],
  syntax: '/tabell [namn]'
 },
 {
  id: 'diagram',
  trigger: '/diagram',
  icon: '📈',
  label: 'Skapa diagram i ett klick',
  category: 'Vy',
  desc: 'Skapa ett live-diagram från markerat område eller tabell',
  aliases: ['chart', 'graf', 'stapel'],
  syntax: '/diagram [titel]'
 },
 {
  id: 'tidslinje',
  trigger: '/tidslinje',
  icon: '↺',
  label: 'Historik & tidsresa',
  category: 'Vy',
  desc: 'Visa eller dölj redigeringstidslinjen för Tidsresa',
  aliases: ['timeline', 'historik', 'tidsresa', 'history'],
  syntax: '/tidslinje'
 },
 {
  id: 'fill',
  trigger: '/fill',
  icon: '⚡',
  label: 'Generera tabell eller matris (/fill)',
  category: 'Data',
  desc: 'Fyll rader/matris med mönster, slumpdata eller formler (t.ex. /fill 20 namn | ålder(24..62) | 2*B)',
  aliases: ['fyll', 'generera', 'generate'],
  syntax: '/fill <antal|RxC> <spec>'
 },
 {
  id: 'sample',
  trigger: '/sample',
  icon: '◈',
  label: 'Consid | Sample demo-dataset',
  category: 'Data',
  desc: 'Infoga syntetiskt svenskt dataset (konsulter, försäljning, projekt, hr, ekonomi_q1_q4, event_deltagare)',
  aliases: ['exempel', 'consid'],
  syntax: '/sample [konsulter|försäljning|projekt|hr|ekonomi_q1_q4|event_deltagare] [rader]'
 },
 {
  id: 'demo',
  trigger: '/demo',
  icon: '✨',
  label: 'Concept Showcase · Demo-galleri',
  category: 'Säkerhet & Demo',
  desc: 'Öppna isolerat demo-galleri eller kör valt offline-demo (/demo <id>)',
  aliases: ['showcase', 'galleri'],
  syntax: '/demo [id]'
 },
 {
  id: 'monster',
  trigger: '/mönster',
  icon: '✦',
  label: 'Fortsätt mönster i markering',
  category: 'Data',
  desc: 'Identifiera talföljd eller kolumnformel i markeringen och fortsätt +5 celler',
  aliases: ['mönster', 'pattern', 'fortsätt'],
  syntax: '/mönster [antal]'
 },
 {
  id: 'slumpa-om',
  trigger: '/slumpa-om',
  icon: '🎲',
  label: 'Slumpa om seed (/slumpa-om)',
  category: 'Data',
  desc: 'Slumpa om alla eller en namngiven slumpgrupp (=SLUMP, =VAL, =EXEMPEL)',
  aliases: ['slumpa', 'reroll', 'seed'],
  syntax: '/slumpa-om [grupp]'
 },
 {
  id: 'berakningar',
  trigger: '/beräkningar',
  icon: 'ƒx',
  label: 'Beräkningsrader (visning & filter)',
  category: 'Vy',
  desc: 'Visualisera, filtrera eller växla visning av rader med formler (=)',
  aliases: ['berakningar', 'formler', 'calc', 'formelrader'],
  syntax: '/beräkningar [filtrera|alla|formler]'
 },
 {
  id: 'rontgen',
  trigger: '/röntgen',
  icon: '🩻',
  label: 'Röntgenlinser (Härkomst / Känslighet / Död kod)',
  category: 'Vy',
  desc: 'Växla röntgenlins: beroendepilar, härkomst & overrides, känslighets-heatmap eller död kod',
  aliases: ['rontgen', 'xray', 'harkomst', 'kanslighet', 'dodkod'],
  syntax: '/röntgen [pilar|härkomst|känslighet|död|av]'
 },
 {
  id: 'kontroll',
  trigger: '/kontroll',
  icon: '✓',
  label: 'Modellkontroll (=KONTROLL / =ASSERT)',
  category: 'Kontroll',
  desc: 'Lägg till modellkontroll som verifierar antaganden (t.ex. /kontroll B10>=0)',
  aliases: ['assert', 'check', 'verifiera'],
  syntax: '/kontroll [villkor]'
 },
 {
  id: 'enhet',
  trigger: '/enhet',
  icon: '⚖',
  label: 'Enhet (h, kWh, km, kr/h, av)',
  category: 'Format',
  desc: 'Sätt valfri enhet på kolumnen för härledning & mjuka krockvarningar (t.ex. /enhet kWh)',
  aliases: ['unit', 'enheter', 'dim'],
  syntax: '/enhet [h|kWh|km|kr/h|st|av]'
 },
 {
  id: 'forslag',
  trigger: '/förslag',
  icon: '🌿',
  label: 'Förslagsgren & Sandlåda',
  category: 'Verktyg',
  desc: 'Starta en isolerad sandlådegren eller granska väntande förslag med semantisk diff',
  aliases: ['forslag', 'branch', 'sandlada', 'proposal'],
  syntax: '/förslag [sandlåda|lista]'
 },
 {
  id: 'anonymisera',
  trigger: '/anonymisera',
  icon: '🎭',
  label: 'Anonymisera blad / Demokopia',
  category: 'Säkerhet & Demo',
  desc: 'Förhandsgranska och byt namn, företag, e-post, PNR & belopp mot konsekvent svensk demo-data',
  aliases: ['anonymize', 'maskera', 'demodata', 'pii'],
  syntax: '/anonymisera'
 },
 {
  id: 'oppna',
  trigger: '/öppna',
  icon: '📂',
  label: 'Öppna CSV eller tabulär JSON',
  category: 'Data',
  desc: 'Importera CSV, TSV eller JSON med tvåvägssparande direkt tillbaka till filen',
  aliases: ['oppna', 'csv', 'json', 'importera', 'fil', 'open', 'import'],
  syntax: '/öppna'
 },
 {
  id: 'osakerhet',
  trigger: '/osäkerhet',
  icon: '📊',
  label: 'Osäkerhet / Probabilistiskt värde',
  category: 'Format',
  desc: 'Sätt kolumntyp Osäkerhet och skriv t.ex. 100k..150k, Normal(120k, 15k) eller 60% chans 100k',
  aliases: ['osakerhet', 'prob', 'intervall', 'chans', 'normal', 'mc', 'montecarlo'],
  syntax: '/osäkerhet [100k..150k]'
 },
 {
  id: 'tarning',
  trigger: '/tärning',
  icon: '🎲',
  label: 'Interaktiv tärning ({{dice}})',
  category: 'Data & Slump',
  desc: 'Infoga en klickbar tärning t.ex. {{dice}}, {{2d6}} eller {{d20}} vars slag går att använda i formler',
  aliases: ['dice', 'tarning', 'd6', 'd20', '2d6', 'slå', 'sla'],
  syntax: '/tärning [d6|2d6|d20]'
 },
 {
  id: 'strukturera',
  trigger: '/strukturera',
  icon: '✨',
  label: 'Strukturera markering (tabell, par, grupper)',
  category: 'Verktyg',
  desc: 'Städa och ordna markerade celler semantiskt — upprepa för nästa vy',
  aliases: ['ordna', 'stada', 'tidy', 'organize', 'par', 'gruppera', 'transponera'],
  syntax: '/strukturera [auto|tabell|par|gruppera|transponera]'
 },
 {
  id: 'timer',
  trigger: '/timer',
  icon: '⏱',
  label: 'Live-timer (klickbar nedräkning)',
  category: 'Verktyg',
  desc: 'Infoga en klickbar timer i cellen (kan läsas i formler med =TOSECONDS(A1))',
  aliases: ['tidtagare', 'nedrakning', 'stopwatch'],
  syntax: '/timer [5m | 30s | 14:30] [etikett]'
 },
 ...LIVE_WIDGET_CATALOG.filter(w => !['timer', 'dice'].includes(w.kind)).map(w => ({
  id: `widget-${w.kind}`,
  trigger: w.trigger,
  icon: w.icon,
  label: w.label.split(' · ')[1] || w.label,
  category: w.category,
  desc: w.detail,
  aliases: w.aliases,
  syntax: `${w.trigger} [argument]`
 }))
]);
