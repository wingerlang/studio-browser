// Keyboard-first `/`-snabbkommandon direkt i Concept | Ark-celler.
// Ren ESM utan Node-beroenden; återanvänder befintlig autocomplete-motor och kompilerar till vanliga ops.

import {SAMPLE_SCHEMAS} from '../suite/datasets.mjs';
import {createTimerToken} from '../suite/liveWidgets.mjs';
import {compileFillDsl} from './fillDsl.mjs';
import {parseSimpleRules} from './formatRules.mjs';
import {cellKey, colIndexToLabel} from './formula.mjs';

function foldSv(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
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
  aliases: ['exempel', 'demo', 'consid'],
  syntax: '/sample [konsulter|försäljning|projekt|hr|ekonomi_q1_q4|event_deltagare] [rader]'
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
 }
]);

/**
 * Matchar en cell-/formelinmatning mot `/`-snabbkommandon.
 * Returnerar `null` för vanlig text, `=formler` och escapade `//literal`.
 */
export function matchSlashCommands(rawInput) {
 const trimmed = String(rawInput ?? '').trimStart();
 if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;

 const body = trimmed.slice(1);
 const wsIdx = body.search(/\s/);
 const cmdToken = (wsIdx >= 0 ? body.slice(0, wsIdx) : body).trim();
 const arg = wsIdx >= 0 ? body.slice(wsIdx + 1).trim() : '';
 const q = foldSv(cmdToken);

 const scored = [];
 for (const cmd of ARK_SLASH_COMMANDS) {
  const trigFold = foldSv(cmd.trigger.slice(1));
  const idFold = foldSv(cmd.id);
  const aliasesFold = cmd.aliases.map(foldSv);
  const labelFold = foldSv(cmd.label);
  const descFold = foldSv(cmd.desc);

  let score = 0;
  if (!q) {
   score = 10;
  } else if (trigFold === q || idFold === q || aliasesFold.includes(q)) {
   score = 100;
  } else if (trigFold.startsWith(q) || idFold.startsWith(q) || aliasesFold.some(a => a.startsWith(q))) {
   score = 80;
  } else if (labelFold.includes(q) || trigFold.includes(q) || aliasesFold.some(a => a.includes(q))) {
   score = 50;
  } else if (descFold.includes(q)) {
   score = 25;
  }
  if (score > 0) scored.push({cmd, score});
 }

 scored.sort((a, b) => b.score - a.score);
 return {
  mode: 'slash',
  query: cmdToken,
  arg,
  items: scored.map(x => ({
   ...x.cmd,
   name: x.cmd.trigger,
   kind: x.cmd.category,
   insertText: x.cmd.trigger
  }))
 };
}

function buildArgResult({commandId, arg, header, canExecute = false, previewSummary = null, replaceStart, replaceEnd, items}) {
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

function filterArgCandidates(candidates, partialRaw) {
 const q = foldSv(partialRaw);
 if (!q) return candidates;
 const scored = [];
 for (const cand of candidates) {
  const fields = [cand.name, cand.insertText, ...(cand.aliases || [])].filter(Boolean).map(foldSv);
  let score = 0;
  if (fields.some(f => f === q)) score = 100;
  else if (fields.some(f => f.startsWith(q))) score = 85;
  else if (fields.some(f => f.includes(q))) score = 60;
  else if (foldSv(cand.desc).includes(q)) score = 25;
  if (score > 0) scored.push({...cand, score});
 }
 scored.sort((a, b) => b.score - a.score);
 return scored;
}

function scoreFillCandidate(qFold, item) {
 if (!qFold) return 10;
 const fields = [item.name, item.token, item.insertText, ...(item.aliases || [])].filter(Boolean).map(foldSv);
 if (fields.some(f => f === qFold)) return 100;
 if (fields.some(f => f.startsWith(qFold))) return 85;
 if (fields.some(f => f.includes(qFold))) return 60;
 return foldSv(item.desc).includes(qFold) ? 30 : 0;
}

export const FILL_COLUMN_GENERATORS = Object.freeze([
 {
  id: 'namn',
  token: 'namn',
  insertText: 'namn',
  syntax: 'namn',
  example: 'Astrid Lindqvist',
  category: 'Data',
  aliases: ['name', 'person'],
  desc: 'Fullständigt svenskt namn'
 },
 {
  id: 'förnamn',
  token: 'förnamn',
  insertText: 'förnamn',
  syntax: 'förnamn',
  example: 'Elias',
  category: 'Data',
  aliases: ['fornamn', 'first_name'],
  desc: 'Svenskt förnamn'
 },
 {
  id: 'efternamn',
  token: 'efternamn',
  insertText: 'efternamn',
  syntax: 'efternamn',
  example: 'Bergström',
  category: 'Data',
  aliases: ['last_name'],
  desc: 'Svenskt efternamn'
 },
 {
  id: 'stad',
  token: 'stad',
  insertText: 'stad',
  syntax: 'stad / ort',
  example: 'Göteborg',
  category: 'Data',
  aliases: ['ort', 'city'],
  desc: 'Svensk stad / ort'
 },
 {
  id: 'roll',
  token: 'roll',
  insertText: 'roll',
  syntax: 'roll',
  example: 'Tech Lead',
  category: 'Data',
  aliases: ['role'],
  desc: 'Yrkesroll i projekt/konsultteam'
 },
 {
  id: 'kund',
  token: 'kund',
  insertText: 'kund',
  syntax: 'kund / företag',
  example: 'Nordvik Energi AB',
  category: 'Data',
  aliases: ['företag', 'foretag', 'company', 'org'],
  desc: 'Syntetiskt svenskt kund-/företagsnamn'
 },
 {
  id: 'projekt',
  token: 'projekt',
  insertText: 'projekt',
  syntax: 'projekt',
  example: 'Dataplattform Q3',
  category: 'Data',
  aliases: ['project'],
  desc: 'Projektnamn'
 },
 {
  id: 'status',
  token: 'status',
  insertText: 'status',
  syntax: 'status',
  example: 'Pågår',
  category: 'Data',
  aliases: [],
  desc: 'Statusetikett (Klart, Pågår, Att göra, Blockerad)'
 },
 {
  id: 'epost',
  token: 'epost',
  insertText: 'epost',
  syntax: 'epost / e-post',
  example: 'namn@sample.se',
  category: 'Data',
  aliases: ['e-post', 'email'],
  desc: 'Syntetisk e-postadress'
 },
 {
  id: 'telefon',
  token: 'telefon',
  insertText: 'telefon',
  syntax: 'telefon',
  example: '070-000 42 18',
  category: 'Data',
  aliases: ['phone'],
  desc: 'Syntetiskt svenskt mobilnummer'
 },
 {
  id: 'lorem',
  token: 'lorem',
  insertText: 'lorem',
  syntax: 'lorem / kommentar',
  example: 'Fokus på snabb leverans…',
  category: 'Data',
  aliases: ['text', 'kommentar'],
  desc: 'Svensk kommentar / anteckning'
 },
 {
  id: 'månader',
  token: 'månader',
  insertText: 'månader',
  syntax: 'månader',
  example: 'Januari, Februari…',
  category: 'Sekvens',
  aliases: ['manader', 'months', 'månad', 'manad'],
  desc: 'Månadsnamn i ordning (Jan–Dec)'
 },
 {
  id: 'veckodagar',
  token: 'veckodagar',
  insertText: 'veckodagar',
  syntax: 'veckodagar',
  example: 'Måndag, Tisdag…',
  category: 'Sekvens',
  aliases: ['weekdays', 'dag'],
  desc: 'Veckodagar i ordning (Mån–Sön)'
 },
 {
  id: 'kvartal',
  token: 'kvartal',
  insertText: 'kvartal',
  syntax: 'kvartal',
  example: 'Q1, Q2, Q3, Q4',
  category: 'Sekvens',
  aliases: ['quarters'],
  desc: 'Kvartal i ordning'
 },
 {
  id: 'bokstav',
  token: 'bokstav',
  insertText: 'bokstav',
  syntax: 'bokstav',
  example: 'A, B, C…',
  category: 'Sekvens',
  aliases: ['alpha'],
  desc: 'Löpande bokstavsserie'
 },
 {
  id: 'rad',
  token: 'rad',
  insertText: 'rad',
  syntax: 'rad / index',
  example: '1, 2, 3…',
  category: 'Sekvens',
  aliases: ['index', 'nr'],
  desc: 'Radnummer (1, 2, 3…)'
 },
 {
  id: 'serie',
  token: 'serie',
  insertText: 'serie(1..1)',
  selectRange: [6, 10],
  syntax: 'serie(start..steg)',
  example: '1, 2, 3…',
  category: 'Sekvens',
  aliases: ['seq'],
  desc: 'Talföljd serie(start..steg), t.ex. serie(10..5)'
 },
 {
  id: 'datum',
  token: 'datum',
  insertText: 'datum(2026-01-01)',
  selectRange: [6, 16],
  syntax: 'datum(ÅÅÅÅ-MM-DD)',
  example: '2026-01-01, +1d…',
  category: 'Sekvens',
  aliases: ['date'],
  desc: 'Löpande datum dag för dag från startdatum'
 },
 {
  id: 'ålder',
  token: 'ålder',
  insertText: 'ålder(24..62)',
  selectRange: [6, 12],
  syntax: 'ålder(min..max)',
  example: '24–62',
  category: 'Slump',
  aliases: ['alder', 'age'],
  desc: 'Slumpad ålder inom intervall'
 },
 {
  id: 'slump',
  token: 'slump',
  insertText: 'slump(100..500)',
  selectRange: [6, 14],
  syntax: 'slump(min..max)',
  example: '=SLUMP(100;500)',
  category: 'Slump',
  aliases: ['rand', 'random'],
  desc: 'Live =SLUMP(min;max) (kan slumpas om)'
 },
 {
  id: 'val',
  token: 'val',
  insertText: 'val(Ja;Nej;Kanske)',
  selectRange: [4, 17],
  syntax: 'val(A;B;C)',
  example: '=VAL("Ja";"Nej";…)',
  category: 'Slump',
  aliases: ['pick'],
  desc: 'Slumpat val bland egna alternativ'
 },
 {
  id: 'intervall',
  token: '1..100',
  insertText: '1..100',
  selectRange: [0, 6],
  syntax: 'min..max',
  example: 'Heltal 1–100',
  category: 'Slump',
  aliases: ['intervall', 'range'],
  desc: 'Statiskt slumpintervall min..max'
 },
 {
  id: 'prev*1.1',
  token: 'prev*1.1',
  insertText: 'prev*1.1',
  syntax: 'prev*1.1',
  example: '=B2*1.1',
  category: 'Formel',
  aliases: ['prev', 'föregående', 'foregaende'],
  desc: 'Formel relativt föregående rad (+10%)'
 },
 {
  id: '2*prev',
  token: '2*prev',
  insertText: '2*prev',
  syntax: '2*prev',
  example: '=2*B2',
  category: 'Formel',
  aliases: ['dubbla', 'prev'],
  desc: 'Fördubbla föregående rad'
 },
 {
  id: 'rad*10',
  token: 'rad*10',
  insertText: 'rad*10',
  syntax: 'rad*10',
  example: '10, 20, 30…',
  category: 'Formel',
  aliases: ['row'],
  desc: 'Beräknat från radnummer'
 }
]);

export const FILL_ROW_PRESETS = Object.freeze([
 {id: 'rows-10', name: '10', insertText: '10 ', syntax: '10 <kol1> | <kol2>…', category: 'Rader', desc: '10 rader — välj kolumner i nästa steg'},
 {id: 'rows-20', name: '20', insertText: '20 ', syntax: '20 <kol1> | <kol2>…', category: 'Rader', desc: '20 rader — välj kolumner i nästa steg'},
 {id: 'rows-50', name: '50', insertText: '50 ', syntax: '50 <kol1> | <kol2>…', category: 'Rader', desc: '50 rader — välj kolumner i nästa steg'},
 {id: 'mx-10x12', name: '10x12', insertText: '10x12 ', syntax: '10x12 <spec>', category: 'Matris', desc: 'Matris 10 rader × 12 kolumner'},
 {
  id: 'tpl-team',
  name: '10 namn | ålder(24..62) | stad',
  insertText: '10 namn | ålder(24..62) | stad',
  syntax: 'Snabbmall',
  category: 'Mall',
  isCompleteTemplate: true,
  desc: '10 rader med namn, ålder och stad'
 },
 {
  id: 'tpl-konsult',
  name: '15 namn | roll | stad | slump(650..1200)',
  insertText: '15 namn | roll | stad | slump(650..1200)',
  syntax: 'Snabbmall',
  category: 'Mall',
  isCompleteTemplate: true,
  desc: '15 konsultrader med roll, ort och timpris'
 },
 {
  id: 'tpl-budget',
  name: '12 månader | slump(50..200) | 2*B',
  insertText: '12 månader | slump(50..200) | 2*B',
  syntax: 'Snabbmall',
  category: 'Mall',
  isCompleteTemplate: true,
  desc: '12 månader med live slump & beroende formelkolumn'
 },
 {
  id: 'tpl-matrix',
  name: '10x12 månader x slump(100..500)',
  insertText: '10x12 månader x slump(100..500)',
  syntax: 'Matrismall',
  category: 'Mall',
  isCompleteTemplate: true,
  desc: 'Hel årsmatris med Jan–Dec som kolumnrubriker'
 }
]);

export const FILL_MATRIX_SPECS = Object.freeze([
 {
  id: 'mx-slump',
  name: 'slump(1..100)',
  insertText: 'slump(1..100)',
  selectRange: [6, 12],
  syntax: 'slump(min..max)',
  category: 'Matris',
  desc: 'Fyll varje cell med =SLUMP(min;max)'
 },
 {
  id: 'mx-months',
  name: 'månader x slump(100..500)',
  insertText: 'månader x slump(100..500)',
  syntax: 'månader x spec',
  category: 'Matris',
  desc: 'Jan–Dec som kolumnrubriker + slumptal'
 },
 {
  id: 'mx-quarters',
  name: 'kvartal x slump(50..200)',
  insertText: 'kvartal x slump(50..200)',
  syntax: 'kvartal x spec',
  category: 'Matris',
  desc: 'Q1–Q4 som kolumnrubriker + slumptal'
 },
 {
  id: 'mx-seq',
  name: 'serie(1..1)',
  insertText: 'serie(1..1)',
  selectRange: [6, 10],
  syntax: 'serie(start..steg)',
  category: 'Matris',
  desc: 'Löpande talföljd genom hela matrisen'
 },
 {id: 'mx-val', name: 'val(A;B;C)', insertText: 'val(A;B;C)', selectRange: [4, 9], syntax: 'val(A;B;C)', category: 'Matris', desc: 'Slumpat val i varje cell'},
 {id: 'mx-range', name: '1..100', insertText: '1..100', selectRange: [0, 6], syntax: 'min..max', category: 'Matris', desc: 'Statiska slumptal i intervall'},
 {id: 'mx-namn', name: 'namn', insertText: 'namn', syntax: 'namn', category: 'Matris', desc: 'Svenska namn i matrisen'}
]);

function buildDynamicColFormulas(beforeCols) {
 const cols = Array.isArray(beforeCols) ? beforeCols.filter(Boolean) : [];
 if (!cols.length) return [];
 let numIdx = -1;
 for (let i = cols.length - 1; i >= 0; i--) {
  if (/(slump|alder|serie|rad|\.\.|\*|prev)/.test(foldSv(cols[i]))) {
   numIdx = i;
   break;
  }
 }
 const refIdx = numIdx >= 0 ? numIdx : cols.length - 1;
 const refLetter = colIndexToLabel(refIdx);
 const out = [
  {
   id: `col-2-${refLetter}`,
   name: `2*${refLetter}`,
   token: `2*${refLetter}`,
   insertText: `2*${refLetter}`,
   syntax: `2*${refLetter}`,
   example: `=2*${refLetter}2`,
   category: 'Formel',
   aliases: ['dubbla', refLetter.toLowerCase()],
   desc: `Dubbla värdet i kolumn ${refLetter}`
  },
  {
   id: `col-pct-${refLetter}`,
   name: `${refLetter}*1.25`,
   token: `${refLetter}*1.25`,
   insertText: `${refLetter}*1.25`,
   syntax: `${refLetter}*1.25`,
   example: `=${refLetter}2*1.25`,
   category: 'Formel',
   aliases: ['moms', refLetter.toLowerCase()],
   desc: `+25% på kolumn ${refLetter}`
  }
 ];
 if (cols.length >= 2) {
  const a = colIndexToLabel(Math.max(0, refIdx - 1));
  if (a !== refLetter) {
   out.push({
    id: `col-sum-${a}-${refLetter}`,
    name: `${a}+${refLetter}`,
    token: `${a}+${refLetter}`,
    insertText: `${a}+${refLetter}`,
    syntax: `${a}+${refLetter}`,
    example: `=${a}2+${refLetter}2`,
    category: 'Formel',
    aliases: ['summa', a.toLowerCase(), refLetter.toLowerCase()],
    desc: `Summera kolumn ${a} och ${refLetter}`
   });
  }
 }
 return out;
}

function buildFillConstantCandidates(constants) {
 const map = new Map();
 for (const c of Array.isArray(constants) ? constants : []) {
  const key = String(c?.key || '').trim();
  if (!key) continue;
  const valStr = c?.value !== undefined && c?.value !== '' ? String(c.value) : '';
  map.set(key.toLowerCase(), {
   id: `konst-${key}`,
   name: `@konst.${key}`,
   token: `@konst.${key}`,
   insertText: `@konst.${key}`,
   syntax: `@konst.${key}`,
   example: valStr || 'Konstant',
   category: 'Konstant',
   aliases: ['konst', key],
   desc: valStr ? `Delad konstant (${valStr}${c?.unit ? ` ${c.unit}` : ''})` : `Delad konstant @konst.${key}`
  });
 }
 for (const [k, ex] of [
  ['timpris', '160*@konst.timpris'],
  ['moms', 'B*@konst.moms']
 ]) {
  if (!map.has(k)) {
   map.set(k, {
    id: `konst-${k}`,
    name: `@konst.${k}`,
    token: `@konst.${k}`,
    insertText: `@konst.${k}`,
    syntax: ex,
    example: 'Delad konstant',
    category: 'Konstant',
    aliases: ['konst', k],
    desc: `Referera till delad konstant @konst.${k}`
   });
  }
 }
 return [...map.values()];
}

/**
 * Kontextkänslig autocomplete för `/fill ...`:
 * 1) Radantal / mall (`/fill `) · 2) Matris (`/fill 10x12 `) · 3) Kolumner med `|` (`/fill 10 namn | ...`).
 */
export function matchFillAutocomplete(rawInput, {constants = []} = {}) {
 const raw = String(rawInput ?? '');
 const headMatch = raw.match(/^\s*\/(?:fill|fyll|generera|generate)\s+/i);
 if (!headMatch) return null;

 const prefixLen = headMatch[0].length;
 const argRaw = raw.slice(prefixLen);
 const argTrimmed = argRaw.trim();

 // Steg 1: Radantal eller hel snabbmall (inget avslutande mellanslag efter talet/matrisen ännu)
 if (!argRaw || /^\d+(?:[x×]\d*)?$/i.test(argRaw)) {
  const qFold = foldSv(argTrimmed);
  const items = FILL_ROW_PRESETS.map(p => ({...p, score: scoreFillCandidate(qFold, p), appendPipe: false, appendSpace: false})).filter(it => it.score > 0);
  if (/^\d+$/.test(argTrimmed) && !FILL_ROW_PRESETS.some(p => p.name === argTrimmed)) {
   items.unshift({
    id: `rows-custom-${argTrimmed}`,
    name: argTrimmed,
    insertText: `${argTrimmed} `,
    syntax: `${argTrimmed} <kol1> | <kol2>…`,
    category: 'Rader',
    desc: `Skapa ${argTrimmed} rader — fortsätt och välj kolumner`,
    score: 120,
    appendPipe: false,
    appendSpace: false
   });
  } else {
   items.sort((a, b) => b.score - a.score);
  }
  return buildArgResult({
   commandId: 'fill',
   arg: argTrimmed,
   header: 'Steg 1 · Välj antal rader eller färdig mall',
   replaceStart: prefixLen,
   replaceEnd: raw.length,
   items: items.map(it => ({...it, kind: it.category, example: it.syntax}))
  });
 }

 // Steg 2: Matris `/fill RxC <spec>`
 const mxMatch = argRaw.match(/^(\d+)\s*[x×]\s*(\d+)\s+(.*)$/i);
 if (mxMatch && !argRaw.includes('|')) {
  const rows = Math.trunc(Number(mxMatch[1]));
  const cols = Math.trunc(Number(mxMatch[2]));
  const partial = mxMatch[3].trimStart();
  const partialFold = foldSv(partial);
  const compiled = argTrimmed ? compileFillDsl(argTrimmed) : {ok: false};
  const seen = new Set();
  const scored = [];
  for (const cand of [...FILL_MATRIX_SPECS, ...FILL_COLUMN_GENERATORS.map(g => ({...g, name: g.insertText}))]) {
   if (seen.has(cand.insertText)) continue;
   seen.add(cand.insertText);
   const s = scoreFillCandidate(partialFold, cand);
   if (s > 0) scored.push({...cand, kind: cand.category, score: s, appendPipe: false, appendSpace: false});
  }
  if (partialFold) scored.sort((a, b) => b.score - a.score);
  return buildArgResult({
   commandId: 'fill',
   arg: argTrimmed,
   header: `Matris ${rows}×${cols} · välj innehåll`,
   canExecute: Boolean(compiled.ok),
   previewSummary: compiled.ok ? compiled.summary : null,
   replaceStart: raw.length - partial.length,
   replaceEnd: raw.length,
   items: scored
  });
 }

 // Steg 3: Kolumnspecifikationer med `|` (`/fill N kol1 | kol2 | ...`)
 const colMatch = argRaw.match(/^(\d+)\s+([\s\S]*)$/);
 if (!colMatch) return null;
 const rowCount = Math.trunc(Number(colMatch[1]));
 const rest = colMatch[2];
 const lastPipeIdx = rest.lastIndexOf('|');
 const beforePipeRaw = lastPipeIdx >= 0 ? rest.slice(0, lastPipeIdx) : '';
 const afterPipeRaw = lastPipeIdx >= 0 ? rest.slice(lastPipeIdx + 1) : rest;
 const partial = afterPipeRaw.trimStart();
 const partialFold = foldSv(partial);
 const beforeCols = beforePipeRaw
  .split('|')
  .map(s => s.trim())
  .filter(Boolean);
 const allCandidates = [
  ...FILL_COLUMN_GENERATORS.map(g => ({...g, name: g.insertText, appendPipe: !g.selectRange})),
  ...buildDynamicColFormulas(beforeCols).map(f => ({...f, appendPipe: true})),
  ...buildFillConstantCandidates(constants).map(c => ({...c, appendPipe: true}))
 ];
 const scored = [];
 for (const cand of allCandidates) {
  const s = scoreFillCandidate(partialFold, cand);
  if (s > 0) scored.push({...cand, kind: cand.category, score: s});
 }
 if (partialFold) scored.sort((a, b) => b.score - a.score);
 const compiled = compileFillDsl(argTrimmed);
 return buildArgResult({
  commandId: 'fill',
  arg: argTrimmed,
  header: `Kolumn ${colIndexToLabel(beforeCols.length)} för ${rowCount} rader`,
  canExecute: Boolean(compiled.ok),
  previewSummary: compiled.ok ? compiled.summary : null,
  replaceStart: raw.length - partial.length,
  replaceEnd: raw.length,
  items: scored
 });
}

/**
 * Kontextkänslig argument-autocomplete efter `/fill `, `/sample `, `/skicka `, `/frys `, `/konstant `, `/scenario `.
 * Returnerar `null` om användaren ännu bara skriver själva `/kommandot` eller saknar argumentförslag.
 */
export function matchSlashArgAutocomplete(rawInput, {constants = [], scenarios = []} = {}) {
 const raw = String(rawInput ?? '');
 const trimmedLeft = raw.trimStart();
 if (!trimmedLeft.startsWith('/') || trimmedLeft.startsWith('//')) return null;

 // Måste finnas minst ett blanksteg efter kommandot
 const wsMatch = raw.match(/^\s*(\/[^\s]+)(\s+)([\s\S]*)$/);
 if (!wsMatch) return null;

 const fillMatch = matchFillAutocomplete(raw, {constants});
 if (fillMatch) return fillMatch;

 const cmdFold = foldSv(wsMatch[1].slice(1));
 const argRaw = wsMatch[3];
 const argTrimmed = argRaw.trim();
 const argOffset = raw.length - argRaw.length;

 // /sample [schema] [rader]
 if (cmdFold === 'sample' || cmdFold === 'exempel' || cmdFold === 'demo' || cmdFold === 'consid') {
  const spaceAfterSchema = argRaw.match(/^(\S+)(\s+)(.*)$/);
  if (!spaceAfterSchema) {
   const partial = argRaw.trimStart();
   const replaceStart = raw.length - partial.length;
   const cands = SAMPLE_SCHEMAS.map(s => ({
    id: `sample-${s.id}`,
    name: s.id,
    insertText: s.id,
    appendSpace: true,
    syntax: `${s.id} [${s.defaultRows} rader]`,
    example: s.label,
    category: 'Sample',
    aliases: [s.label],
    desc: s.description
   }));
   return buildArgResult({
    commandId: 'sample',
    arg: argTrimmed,
    header: 'Consid | Sample — välj dataset',
    canExecute: SAMPLE_SCHEMAS.some(s => foldSv(s.id) === foldSv(argTrimmed)),
    replaceStart,
    replaceEnd: raw.length,
    items: filterArgCandidates(cands, partial)
   });
  }
  const schemaTok = spaceAfterSchema[1];
  const rowsTail = spaceAfterSchema[3].trimStart();
  const matchedSchema = SAMPLE_SCHEMAS.find(s => foldSv(s.id) === foldSv(schemaTok) || foldSv(s.id).startsWith(foldSv(schemaTok)));
  const rowCounts = [10, 15, 25, 50, 100].map(n => ({
   id: `sample-rows-${n}`,
   name: String(n),
   insertText: String(n),
   syntax: `${schemaTok} ${n}`,
   example: `${n} rader`,
   category: 'Rader',
   desc: `Generera ${n} syntetiska rader${matchedSchema ? ` för ${matchedSchema.label}` : ''}`
  }));
  return buildArgResult({
   commandId: 'sample',
   arg: argTrimmed,
   header: matchedSchema ? `${matchedSchema.label} · antal rader` : 'Consid | Sample · antal rader',
   canExecute: Boolean(matchedSchema),
   previewSummary: matchedSchema ? `${matchedSchema.label} (${rowsTail || matchedSchema.defaultRows} rader)` : null,
   replaceStart: raw.length - rowsTail.length,
   replaceEnd: raw.length,
   items: filterArgCandidates(rowCounts, rowsTail)
  });
 }

 // /skicka [deck|board|notes]
 if (cmdFold === 'skicka' || cmdFold === 'send') {
  const partial = argRaw.trimStart();
  const cands = [
   {
    id: 'send-deck',
    name: 'deck',
    insertText: 'deck',
    syntax: 'skicka deck',
    category: 'Dela',
    aliases: ['slides', 'presentation'],
    desc: 'Skicka markeringen direkt till Concept | Deck'
   },
   {
    id: 'send-board',
    name: 'board',
    insertText: 'board',
    syntax: 'skicka board',
    category: 'Dela',
    aliases: ['tavla', 'whiteboard'],
    desc: 'Skicka markeringen direkt till Concept | Board'
   },
   {
    id: 'send-notes',
    name: 'notes',
    insertText: 'notes',
    syntax: 'skicka notes',
    category: 'Dela',
    aliases: ['anteckningar'],
    desc: 'Skicka markeringen direkt till Concept | Notes'
   }
  ];
  return buildArgResult({
   commandId: 'skicka',
   arg: argTrimmed,
   header: 'Skicka markering till…',
   canExecute: Boolean(argTrimmed),
   replaceStart: raw.length - partial.length,
   replaceEnd: raw.length,
   items: filterArgCandidates(cands, partial)
  });
 }

 // /frys [antal|kol N]
 if (cmdFold === 'frys' || cmdFold === 'freeze' || cmdFold === 'las') {
  const partial = argRaw.trimStart();
  const cands = [
   {id: 'frys-1', name: '1', insertText: '1', syntax: '/frys 1', category: 'Vy', desc: 'Frys översta rubrikraden'},
   {id: 'frys-2', name: '2', insertText: '2', syntax: '/frys 2', category: 'Vy', desc: 'Frys 2 rader överst'},
   {id: 'frys-0', name: '0', insertText: '0', syntax: '/frys 0', category: 'Vy', desc: 'Lås upp alla frysta rader'},
   {
    id: 'frys-kol-1',
    name: 'kol 1',
    insertText: 'kol 1',
    syntax: '/frys kol 1',
    category: 'Vy',
    aliases: ['kolumn'],
    desc: 'Frys första kolumnen (A) till vänster'
   },
   {id: 'frys-kol-2', name: 'kol 2', insertText: 'kol 2', syntax: '/frys kol 2', category: 'Vy', aliases: ['kolumn'], desc: 'Frys kolumn A–B till vänster'}
  ];
  return buildArgResult({
   commandId: 'frys',
   arg: argTrimmed,
   header: 'Frys rader eller kolumner',
   canExecute: Boolean(argTrimmed),
   replaceStart: raw.length - partial.length,
   replaceEnd: raw.length,
   items: filterArgCandidates(cands, partial)
  });
 }

 // /konstant [nyckel]
 if (cmdFold === 'konstant' || cmdFold === 'konst' || cmdFold === 'const') {
  const partial = argRaw.trimStart();
  const seen = new Set();
  const cands = [];
  for (const c of Array.isArray(constants) ? constants : []) {
   const k = String(c?.key || '').trim();
   if (!k || seen.has(k.toLowerCase())) continue;
   seen.add(k.toLowerCase());
   cands.push({
    id: `konst-${k}`,
    name: k,
    insertText: k,
    syntax: `=@konst.${k}`,
    category: 'Konstant',
    desc: c?.value !== undefined ? `Värde: ${c.value}` : 'Delad organisationskonstant'
   });
  }
  for (const fallbackKey of ['timpris', 'moms']) {
   if (!seen.has(fallbackKey)) {
    cands.push({
     id: `konst-${fallbackKey}`,
     name: fallbackKey,
     insertText: fallbackKey,
     syntax: `=@konst.${fallbackKey}`,
     category: 'Konstant',
     desc: `Infoga delad konstant =@konst.${fallbackKey}`
    });
   }
  }
  return buildArgResult({
   commandId: 'konstant',
   arg: argTrimmed,
   header: 'Välj delad konstant (@konst)',
   canExecute: Boolean(argTrimmed),
   replaceStart: raw.length - partial.length,
   replaceEnd: raw.length,
   items: filterArgCandidates(cands, partial)
  });
 }

 // /scenario [namn]
 if (cmdFold === 'scenario' || cmdFold === 'sc' || cmdFold === 'bas' || cmdFold === 'kris' || cmdFold === 'optimistisk') {
  const partial = argRaw.trimStart();
  const seen = new Set();
  const cands = [];
  for (const sc of Array.isArray(scenarios) ? scenarios : []) {
   const name = String(sc?.name || '').trim();
   if (!name || seen.has(foldSv(name))) continue;
   seen.add(foldSv(name));
   cands.push({
    id: `sc-${sc.id || name}`,
    name,
    insertText: name,
    syntax: `/scenario ${name}`,
    category: 'Scenario',
    desc: 'Växla till sparat scenario'
   });
  }
  for (const presetName of ['Bas', 'Optimistisk', 'Kris']) {
   if (!seen.has(foldSv(presetName))) {
    cands.push({
     id: `sc-preset-${foldSv(presetName)}`,
     name: presetName,
     insertText: presetName,
     syntax: `/scenario ${presetName}`,
     category: 'Scenario',
     desc: `Spara eller växla till scenario "${presetName}"`
    });
   }
  }
  return buildArgResult({
   commandId: 'scenario',
   arg: argTrimmed,
   header: 'Spara eller växla scenario',
   canExecute: Boolean(argTrimmed),
   replaceStart: argOffset + (argRaw.length - argRaw.trimStart().length),
   replaceEnd: raw.length,
   items: filterArgCandidates(cands, partial)
  });
 }

 return null;
}

function resolveCommandObj(commandOrId) {
 if (commandOrId && typeof commandOrId === 'object' && commandOrId.id) return commandOrId;
 const raw = String(commandOrId ?? '').trim();
 if (raw.startsWith('/')) {
  const m = matchSlashCommands(raw);
  return {cmd: m?.items?.[0] || null, parsedArg: m?.arg || ''};
 }
 const q = foldSv(raw.replace(/^\/+/, ''));
 const found = ARK_SLASH_COMMANDS.find(c => foldSv(c.id) === q || foldSv(c.trigger.slice(1)) === q || c.aliases.some(a => foldSv(a) === q)) || null;
 return {cmd: found, parsedArg: ''};
}

/**
 * Kompilerar ett `/`-snabbkommando till vanliga Ark-operationer (`ops`) och/eller UI-åtgärder (`uiAction`).
 */
export function compileSlashCommand(doc, commandOrId, {sheetId = null, col = 0, row = 0, arg = '', today = null} = {}) {
 const resolved = typeof commandOrId === 'object' && commandOrId?.id ? {cmd: commandOrId, parsedArg: ''} : resolveCommandObj(commandOrId);
 const cmd = resolved.cmd;
 if (!cmd) return {ok: false, error: 'Okänt snabbkommando.'};

 const effectiveArg = String(arg || resolved.parsedArg || '').trim();
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 const key = cellKey(col, row);
 const existingCell = sheet?.cells?.[key];
 const existingRaw = String(existingCell?.raw ?? '');
 const colMeta = sheet?.columns?.[String(col)] || {};
 const todayStr = today || new Date().toISOString().slice(0, 10);

 const ops = [];
 let uiAction = null;
 let uiPayload = null;
 let insertText = null;
 let toast = '';

 switch (cmd.id) {
  case 'valuta':
   ops.push({type: 'col:update', sheetId: sid, col, patch: {type: 'currency', currency: 'SEK', decimals: 0}});
   if (effectiveArg) ops.push({type: 'cell:set', sheetId: sid, key, raw: effectiveArg});
   toast = 'Kolumntyp satt till Valuta (SEK)';
   break;

  case 'procent':
   ops.push({type: 'col:update', sheetId: sid, col, patch: {type: 'percent', decimals: 1}});
   if (effectiveArg) ops.push({type: 'cell:set', sheetId: sid, key, raw: effectiveArg});
   toast = 'Kolumntyp satt till Procent';
   break;

  case 'datum':
   ops.push({type: 'col:update', sheetId: sid, col, patch: {type: 'date'}});
   if (effectiveArg) ops.push({type: 'cell:set', sheetId: sid, key, raw: effectiveArg});
   else if (!existingRaw) ops.push({type: 'cell:set', sheetId: sid, key, raw: todayStr});
   toast = 'Kolumntyp satt till Datum';
   break;

  case 'ja-nej': {
   ops.push({type: 'col:update', sheetId: sid, col, patch: {type: 'checkbox'}});
   const lowArg = foldSv(effectiveArg);
   if (lowArg === 'ja' || lowArg === 'true' || lowArg === '1' || lowArg === 'sant') {
    ops.push({type: 'cell:set', sheetId: sid, key, raw: 'true'});
   } else if (lowArg === 'nej' || lowArg === 'false' || lowArg === '0' || lowArg === 'falskt') {
    ops.push({type: 'cell:set', sheetId: sid, key, raw: 'false'});
   } else if (!existingRaw || !/^(true|false|sant|falskt|ja|nej|1|0)$/i.test(existingRaw.trim())) {
    ops.push({type: 'cell:set', sheetId: sid, key, raw: 'false'});
   }
   toast = 'Kolumntyp satt till Kryssruta';
   break;
  }

  case 'stapel': {
   const nextBar = !Boolean(colMeta.databar);
   ops.push({type: 'col:update', sheetId: sid, col, patch: {databar: nextBar}});
   toast = nextBar ? 'Datastaplar aktiverade' : 'Datastaplar dolda';
   break;
  }

  case 'person':
   ops.push({type: 'col:update', sheetId: sid, col, patch: {type: 'person'}});
   if (effectiveArg) {
    ops.push({type: 'cell:set', sheetId: sid, key, raw: effectiveArg});
    toast = `Person satt till ${effectiveArg}`;
   } else {
    uiAction = 'focus-edit';
    insertText = '@';
    toast = 'Kolumntyp Person — välj @namn';
   }
   break;

  case 'hamta':
   uiAction = 'open-finder';
   break;

  case 'konstant':
   if (effectiveArg) {
    const cleanKey = effectiveArg.replace(/^@?konst\./i, '');
    ops.push({type: 'cell:set', sheetId: sid, key, raw: `=@konst.${cleanKey}`});
    toast = `Infogade =@konst.${cleanKey}`;
   } else {
    uiAction = 'insert-formula';
    insertText = '=@konst.';
   }
   break;

  case 'simulera':
   if (foldSv(effectiveArg) === 'widget') {
    uiAction = 'add-widget';
   } else {
    uiAction = 'start-whatif';
   }
   break;

  case 'malsok':
   uiAction = 'start-goalseek';
   uiPayload = {targetValue: effectiveArg};
   break;

  case 'scenario':
   if (effectiveArg) {
    const existingSc = Object.values(doc?.scenarios || {}).find(s => foldSv(s?.name) === foldSv(effectiveArg));
    if (existingSc) {
     ops.push({type: 'scenario:apply', id: existingSc.id});
     toast = `Växlade till scenario "${existingSc.name}"`;
    } else {
     ops.push({type: 'scenario:save', name: effectiveArg, sheetId: sid, setBase: foldSv(effectiveArg) === 'bas'});
     toast = `Sparade scenario "${effectiveArg}"`;
    }
   } else {
    uiAction = 'open-scenarios';
   }
   break;

  case 'kpi': {
   const nextKpi = !Boolean(existingCell?.kpi);
   const colHdr = sheet?.cells?.[cellKey(col, 0)]?.raw || colMeta.title || '';
   const rowLbl = sheet?.cells?.[cellKey(0, row)]?.raw || '';
   const kpiLabel = effectiveArg || existingCell?.kpiLabel || [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet?.name || 'Blad'} ${key}`;
   ops.push({
    type: 'cell:set',
    sheetId: sid,
    key,
    kpi: nextKpi,
    ...(nextKpi ? {kpiLabel} : {})
   });
   toast = nextKpi ? `KPI-cell markerad (${key})` : 'KPI-markering borttagen';
   break;
  }

  case 'fargregel':
   if (effectiveArg) {
    const parsed = parseSimpleRules(effectiveArg, {defaultScope: `col:${col}`, activeCol: col, activeRow: row});
    if (!parsed.ok) return {ok: false, error: parsed.error};
    for (const rule of parsed.rules) {
     ops.push({type: 'formatRule:upsert', sheetId: sid, rule});
    }
    toast = `Lade till ${parsed.rules.length} ${parsed.rules.length === 1 ? 'regel' : 'regler'} (Ctrl+Z ångrar)`;
   } else {
    uiAction = 'open-rules';
   }
   break;

  case 'frys': {
   const curFrozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
   const curFrozenCols = Math.max(0, Number(sheet?.frozenCols) || 0);
   const argFold = foldSv(effectiveArg);
   const colMatch = argFold.match(/^(?:kol|kolumn|col)\s*(\d+)?$/);
   if (colMatch) {
    const targetColCount =
     colMatch[1] !== undefined ? Math.max(0, Math.min(5, Math.trunc(Number(colMatch[1])))) : curFrozenCols === col + 1 ? 0 : Math.min(5, col + 1);
    ops.push({type: 'sheet:setFrozen', sheetId: sid, frozenCols: targetColCount});
    toast = targetColCount > 0 ? `Fryst ${targetColCount} ${targetColCount === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta';
    break;
   }
   let nextFrozen;
   if (effectiveArg !== '') {
    const n = Math.trunc(Number(effectiveArg));
    nextFrozen = Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : curFrozenRows;
   } else {
    const targetRowCount = row + 1;
    nextFrozen = curFrozenRows === targetRowCount ? 0 : Math.min(10, targetRowCount);
   }
   ops.push({type: 'sheet:setFrozen', sheetId: sid, frozenRows: nextFrozen});
   toast = nextFrozen > 0 ? `Fryst ${nextFrozen} ${nextFrozen === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta';
   break;
  }

  case 'skicka': {
   const target = foldSv(effectiveArg);
   if (target === 'board' || target === 'tavla' || target === 'whiteboard') uiAction = 'send-board';
   else if (target === 'deck' || target === 'slides' || target === 'presentation') uiAction = 'send-deck';
   else if (target === 'notes' || target === 'anteckningar') uiAction = 'send-notes';
   else uiAction = 'open-send';
   break;
  }

  case 'skicka-board':
   uiAction = 'send-board';
   break;

  case 'skicka-deck':
   uiAction = 'send-deck';
   break;

  case 'tabell':
   uiAction = 'create-table';
   if (effectiveArg) uiPayload = {name: effectiveArg};
   break;

  case 'diagram':
   uiAction = 'create-chart';
   if (effectiveArg) uiPayload = {title: effectiveArg};
   break;

  case 'fill': {
   if (!effectiveArg) {
    uiAction = 'focus-edit';
    insertText = '/fill 15 namn | ålder(24..62) | stad | slump(100..500)';
    toast = 'Redigera /fill-mönstret och tryck Enter';
    break;
   }
   const compiled = compileFillDsl(effectiveArg, {doc, sheetId: sid, startCol: col, startRow: row});
   if (!compiled.ok) return {ok: false, error: compiled.error};
   ops.push(...compiled.ops);
   toast = compiled.summary;
   break;
  }

  case 'sample': {
   const targetSpec = effectiveArg || 'konsulter 10';
   const compiled = compileFillDsl(`sample ${targetSpec}`, {doc, sheetId: sid, startCol: col, startRow: row});
   if (!compiled.ok) return {ok: false, error: compiled.error};
   ops.push(...compiled.ops);
   toast = `Laddade demo-dataset: ${compiled.summary}`;
   break;
  }

  case 'monster': {
   const count = Math.max(1, Math.min(50, Math.trunc(Number(effectiveArg) || 5)));
   uiAction = 'detect-pattern';
   uiPayload = {count};
   break;
  }

  case 'slumpa-om':
   ops.push({type: 'ark:rerollSeed', ...(effectiveArg ? {group: effectiveArg} : {all: true})});
   toast = effectiveArg ? `Slumpade om grupp "${effectiveArg}" (Ctrl+Z ångrar)` : 'Slumpade om alla slumptal (Ctrl+Z ångrar)';
   break;

  case 'berakningar': {
   const sub = foldSv(effectiveArg);
   if (sub === 'filtrera' || sub === 'filter' || sub === 'endast') {
    uiAction = 'toggle-calc-filter';
   } else if (sub === 'alla' || sub === 'visa') {
    uiAction = 'show-all-calc-rows';
   } else if (sub === 'formler' || sub === 'raw') {
    uiAction = 'toggle-calc-formulas';
   } else {
    uiAction = 'open-calc-rows';
   }
   break;
  }

  case 'rontgen': {
   const sub = foldSv(effectiveArg);
   let lens = null;
   let active = true;
   if (sub === 'av' || sub === 'off' || sub === 'stang') {
    active = false;
   } else if (sub.startsWith('har') || sub.startsWith('prov') || sub.startsWith('over')) {
    lens = 'provenance';
   } else if (sub.startsWith('kan') || sub.startsWith('sens') || sub.startsWith('heat')) {
    lens = 'sensitivity';
   } else if (sub.startsWith('dod') || sub.startsWith('dead') || sub.startsWith('spok')) {
    lens = 'deadcode';
   } else if (sub.startsWith('pil') || sub.startsWith('lin') || sub.startsWith('dep')) {
    lens = 'lineage';
   }
   uiAction = 'xray';
   uiPayload = {lens, active};
   toast = !active ? 'Röntgen av' : lens ? `Röntgenlins: ${lens}` : 'Röntgenlinser';
   break;
  }

  case 'kontroll': {
   if (effectiveArg) {
    const cond = effectiveArg.replace(/^=/, '').trim();
    ops.push({type: 'cell:set', sheetId: sid, key, raw: `=KONTROLL(${cond}; "Kontroll bruten: ${cond.replace(/"/g, "'")}")`});
    toast = `Lade till modellkontroll i ${key}`;
   } else {
    uiAction = 'insert-formula';
    insertText = '=KONTROLL(; "Kontroll bruten")';
   }
   break;
  }

  case 'enhet': {
   const argClean = String(effectiveArg || '').trim();
   const low = foldSv(argClean);
   const nextUnit = !argClean || low === 'av' || low === 'ingen' || low === 'off' ? '' : argClean.slice(0, 16);
   ops.push({type: 'col:update', sheetId: sid, col, patch: {unit: nextUnit}});
   toast = nextUnit ? `Kolumnenhet satt till "${nextUnit}"` : 'Kolumnenhet borttagen';
   break;
  }

  case 'forslag': {
   const sub = foldSv(effectiveArg);
   if (sub.startsWith('sand') || sub.startsWith('ny') || sub === 'start') {
    uiAction = 'start-sandbox';
   } else {
    uiAction = 'open-scenarios';
   }
   break;
  }

  case 'anonymisera':
   uiAction = 'open-anonymize';
   if (effectiveArg) uiPayload = {seed: effectiveArg};
   break;

  case 'oppna':
   uiAction = 'open-data-file';
   break;

  case 'osakerhet':
   ops.push({type: 'col:update', sheetId: sid, col, patch: {type: 'probabilistic'}});
   if (effectiveArg) {
    ops.push({type: 'cell:set', sheetId: sid, key, raw: effectiveArg});
    toast = `Osäkerhetsvärde satt (${effectiveArg})`;
   } else {
    uiAction = 'focus-edit';
    insertText = existingRaw && !existingRaw.startsWith('/') ? existingRaw : '100k..150k';
    toast = 'Kolumntyp satt till Osäkerhet — skriv t.ex. 100k..150k eller 60% chans 100k';
   }
   break;

  case 'tarning': {
   const argClean = String(effectiveArg || '').trim();
   const diceRaw = argClean
    ? argClean.startsWith('{{')
     ? argClean
     : /^(?:dice|tärning|tarning|\d{0,2}d\d+)$/i.test(argClean.split(/[:#]/)[0].trim())
       ? `{{${argClean}}}`
       : `{{dice:${argClean}}}`
    : '{{dice}}';
   ops.push({type: 'cell:set', sheetId: sid, key, raw: diceRaw});
   toast = `Tärning infogad (${diceRaw}) — klicka på tärningen för att slå`;
   break;
  }

  case 'strukturera': {
   const sub = foldSv(effectiveArg);
   let mode = 'auto';
   if (sub.startsWith('tabell') || sub.startsWith('kompakt') || sub === 'compact') mode = 'compact-table';
   else if (sub.startsWith('par') || sub.startsWith('pair')) mode = 'pairs';
   else if (sub.startsWith('grupp') || sub.startsWith('klust') || sub === 'group') mode = 'group';
   else if (sub.startsWith('transp')) mode = 'transpose';
   uiAction = 'organize-selection';
   uiPayload = {mode};
   break;
  }

  case 'timer': {
   const token = createTimerToken(effectiveArg || '5m');
   ops.push({type: 'cell:set', sheetId: sid, key, raw: token});
   toast = `Timer infogad — starta den och referera med =TOSECONDS(${key})`;
   break;
  }

  default:
   return {ok: false, error: 'Okänt snabbkommando.'};
 }

 return {
  ok: true,
  command: cmd,
  sheetId: sid,
  key,
  ops,
  uiAction,
  uiPayload,
  insertText,
  toast
 };
}
