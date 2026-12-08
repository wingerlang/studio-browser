// Funktionskatalog och autocomplete-matchning för Concept | Ark.

export const ARK_FUNCTION_CATALOG = Object.freeze([
 {name: 'SUMMA', syntax: 'SUMMA(område)', desc: 'Summerar alla tal i ett område', category: 'Bas', popular: true},
 {name: 'SUM', syntax: 'SUM(range)', desc: 'Engelskt alias för SUMMA', category: 'Bas', aliasOf: 'SUMMA'},
 {name: 'MEDEL', syntax: 'MEDEL(område)', desc: 'Beräknar aritmetiskt medelvärde', category: 'Bas', popular: true},
 {name: 'AVERAGE', syntax: 'AVERAGE(range)', desc: 'Engelskt alias för MEDEL', category: 'Bas', aliasOf: 'MEDEL'},
 {name: 'ANTAL', syntax: 'ANTAL(område)', desc: 'Räknar antal celler med tal', category: 'Bas', popular: true},
 {name: 'COUNT', syntax: 'COUNT(range)', desc: 'Engelskt alias för ANTAL', category: 'Bas', aliasOf: 'ANTAL'},
 {name: 'ANTALV', syntax: 'ANTALV(område)', desc: 'Räknar alla icke-tomma celler', category: 'Bas'},
 {name: 'COUNTA', syntax: 'COUNTA(range)', desc: 'Engelskt alias för ANTALV', category: 'Bas', aliasOf: 'ANTALV'},
 {name: 'MIN', syntax: 'MIN(område)', desc: 'Hittar minsta värdet', category: 'Bas', popular: true},
 {name: 'MAX', syntax: 'MAX(område)', desc: 'Hittar största värdet', category: 'Bas', popular: true},
 {name: 'MEDIAN', syntax: 'MEDIAN(område)', desc: 'Beräknar medianvärdet', category: 'Statistik'},
 {name: 'OM', syntax: 'OM(villkor; sant; falskt)', desc: 'Returnerar olika värden beroende på villkor', category: 'Logik', popular: true},
 {name: 'IF', syntax: 'IF(cond; trueVal; falseVal)', desc: 'Engelskt alias för OM', category: 'Logik', aliasOf: 'OM'},
 {name: 'OMFEL', syntax: 'OMFEL(uttryck; ersättning)', desc: 'Ersätter formelfel som #DIV/0! med eget värde', category: 'Logik'},
 {name: 'IFERROR', syntax: 'IFERROR(expr; fallback)', desc: 'Engelskt alias för OMFEL', category: 'Logik', aliasOf: 'OMFEL'},
 {name: 'OCH', syntax: 'OCH(v1; v2; …)', desc: 'Sant om alla villkor är sanna', category: 'Logik'},
 {name: 'AND', syntax: 'AND(v1; v2; …)', desc: 'Engelskt alias för OCH', category: 'Logik', aliasOf: 'OCH'},
 {name: 'ELLER', syntax: 'ELLER(v1; v2; …)', desc: 'Sant om minst ett villkor är sant', category: 'Logik'},
 {name: 'OR', syntax: 'OR(v1; v2; …)', desc: 'Engelskt alias för ELLER', category: 'Logik', aliasOf: 'ELLER'},
 {name: 'ICKE', syntax: 'ICKE(villkor)', desc: 'Vänder sant till falskt och tvärtom', category: 'Logik'},
 {name: 'NOT', syntax: 'NOT(cond)', desc: 'Engelskt alias för ICKE', category: 'Logik', aliasOf: 'ICKE'},
 {name: 'SUMMA.OM', syntax: 'SUMMA.OM(område; villkor; [summaområde])', desc: 'Summerar celler som matchar villkor', category: 'Villkor', popular: true},
 {name: 'SUMIF', syntax: 'SUMIF(range; criteria; [sumRange])', desc: 'Engelskt alias för SUMMA.OM', category: 'Villkor', aliasOf: 'SUMMA.OM'},
 {name: 'ANTAL.OM', syntax: 'ANTAL.OM(område; villkor)', desc: 'Räknar celler som matchar villkor', category: 'Villkor'},
 {name: 'COUNTIF', syntax: 'COUNTIF(range; criteria)', desc: 'Engelskt alias för ANTAL.OM', category: 'Villkor', aliasOf: 'ANTAL.OM'},
 {name: 'MEDEL.OM', syntax: 'MEDEL.OM(område; villkor; [medelområde])', desc: 'Medelvärde av celler som matchar villkor', category: 'Villkor'},
 {name: 'AVERAGEIF', syntax: 'AVERAGEIF(range; criteria; [avgRange])', desc: 'Engelskt alias för MEDEL.OM', category: 'Villkor', aliasOf: 'MEDEL.OM'},
 {name: 'MIN.OM', syntax: 'MIN.OM(område; villkor; [värdeområde])', desc: 'Minsta värdet bland celler som matchar villkor', category: 'Villkor'},
 {name: 'MINIF', syntax: 'MINIF(range; criteria; [valueRange])', desc: 'Engelskt alias för MIN.OM', category: 'Villkor', aliasOf: 'MIN.OM'},
 {name: 'MAX.OM', syntax: 'MAX.OM(område; villkor; [värdeområde])', desc: 'Största värdet bland celler som matchar villkor', category: 'Villkor'},
 {name: 'MAXIF', syntax: 'MAXIF(range; criteria; [valueRange])', desc: 'Engelskt alias för MAX.OM', category: 'Villkor', aliasOf: 'MAX.OM'},
 {name: 'UNIKA', syntax: 'UNIKA(område)', desc: 'Räknar antal unika värden i ett område', category: 'Statistik'},
 {name: 'COUNTUNIQUE', syntax: 'COUNTUNIQUE(range)', desc: 'Engelskt alias för UNIKA', category: 'Statistik', aliasOf: 'UNIKA'},
 {name: 'AVRUNDA', syntax: 'AVRUNDA(tal; antal_siffror)', desc: 'Avrundar tal till angivna decimaler', category: 'Matte'},
 {name: 'ROUND', syntax: 'ROUND(num; digits)', desc: 'Engelskt alias för AVRUNDA', category: 'Matte', aliasOf: 'AVRUNDA'},
 {name: 'ABS', syntax: 'ABS(tal)', desc: 'Absolutbelopp utan tecken', category: 'Matte'},
 {name: 'FLOOR', syntax: 'FLOOR(tal; [steg])', desc: 'Avrundar nedåt', category: 'Matte'},
 {name: 'CEIL', syntax: 'CEIL(tal; [steg])', desc: 'Avrundar uppåt', category: 'Matte'},
 {name: 'INT', syntax: 'INT(tal)', desc: 'Närmaste lägre heltal', category: 'Matte'},
 {name: 'SQRT', syntax: 'SQRT(tal)', desc: 'Kvadratrot', category: 'Matte'},
 {name: 'POW', syntax: 'POW(bas; exponent)', desc: 'Upphöjer bas med exponent', category: 'Matte'},
 {name: 'MOD', syntax: 'MOD(tal; nämnare)', desc: 'Rest vid division', category: 'Matte'},
 {name: 'CONCAT', syntax: 'CONCAT(a; b; …)', desc: 'Slår ihop text och värden', category: 'Text'},
 {name: 'LÄNGD', syntax: 'LÄNGD(text)', desc: 'Antal tecken i text', category: 'Text'},
 {name: 'LEN', syntax: 'LEN(text)', desc: 'Engelskt alias för LÄNGD', category: 'Text', aliasOf: 'LÄNGD'},
 {name: 'VERSALER', syntax: 'VERSALER(text)', desc: 'Gör om text till VERSALER', category: 'Text'},
 {name: 'UPPER', syntax: 'UPPER(text)', desc: 'Engelskt alias för VERSALER', category: 'Text', aliasOf: 'VERSALER'},
 {name: 'GEMENER', syntax: 'GEMENER(text)', desc: 'Gör om text till gemener', category: 'Text'},
 {name: 'LOWER', syntax: 'LOWER(text)', desc: 'Engelskt alias för GEMENER', category: 'Text', aliasOf: 'GEMENER'},
 {name: 'RENSA', syntax: 'RENSA(text)', desc: 'Tar bort inledande och avslutande mellanslag', category: 'Text'},
 {name: 'TRIM', syntax: 'TRIM(text)', desc: 'Engelskt alias för RENSA', category: 'Text', aliasOf: 'RENSA'},
 {name: 'VÄNSTER', syntax: 'VÄNSTER(text; [n])', desc: 'Första n tecknen från vänster', category: 'Text'},
 {name: 'LEFT', syntax: 'LEFT(text; [n])', desc: 'Engelskt alias för VÄNSTER', category: 'Text', aliasOf: 'VÄNSTER'},
 {name: 'HÖGER', syntax: 'HÖGER(text; [n])', desc: 'Sista n tecknen från höger', category: 'Text'},
 {name: 'RIGHT', syntax: 'RIGHT(text; [n])', desc: 'Engelskt alias för HÖGER', category: 'Text', aliasOf: 'HÖGER'},
 {name: 'INDEX', syntax: 'INDEX(område; rad; [kolumn])', desc: 'Hämtar värde på viss rad/kolumn', category: 'Sök'},
 {name: 'PASSA', syntax: 'PASSA(sök; område; [typ])', desc: 'Returnerar position i ett område', category: 'Sök'},
 {name: 'MATCH', syntax: 'MATCH(lookup; range; [type])', desc: 'Engelskt alias för PASSA', category: 'Sök', aliasOf: 'PASSA'},
 {name: 'LETARAD', syntax: 'LETARAD(sök; tabell; kolumn; [exakt])', desc: 'Slår upp värde i första kolumnen', category: 'Sök', popular: true},
 {name: 'VLOOKUP', syntax: 'VLOOKUP(lookup; table; col; [approx])', desc: 'Engelskt alias för LETARAD', category: 'Sök', aliasOf: 'LETARAD'},
 {name: 'XLOOKUP', syntax: 'XLOOKUP(sök; sökområde; retur; [saknas])', desc: 'Flexibelt uppslag mellan två kolumner', category: 'Sök'},
 {name: 'IDAG', syntax: 'IDAG()', desc: 'Dagens datum (ÅÅÅÅ-MM-DD)', category: 'Datum'},
 {name: 'TODAY', syntax: 'TODAY()', desc: 'Engelskt alias för IDAG', category: 'Datum', aliasOf: 'IDAG'},
 {name: 'NU', syntax: 'NU()', desc: 'Dagens datum och tid', category: 'Datum'},
 {name: 'NOW', syntax: 'NOW()', desc: 'Engelskt alias för NU', category: 'Datum', aliasOf: 'NU'},
 {name: 'SLUMP', syntax: 'SLUMP([min]; [max]; [grupp])', desc: 'Deterministiskt slumptal eller heltal i intervall', category: 'Data & Slump', popular: true},
 {name: 'RANDOM', syntax: 'RANDOM([min]; [max]; [group])', desc: 'Engelskt alias för SLUMP', category: 'Data & Slump', aliasOf: 'SLUMP'},
 {
  name: 'VAL',
  syntax: 'VAL(alt1; alt2; … | område)',
  desc: 'Väljer deterministiskt ett alternativ eller från cellområde',
  category: 'Data & Slump',
  popular: true
 },
 {
  name: 'EXEMPEL',
  syntax: 'EXEMPEL(kategori; [grupp])',
  desc: 'Genererar syntetiskt svenskt värde (namn, stad, roll, kund, lorem)',
  category: 'Data & Slump',
  popular: true
 },
 {name: 'SERIE', syntax: 'SERIE(antal; [kol]; [start]; [steg])', desc: 'Skapar en talsekvens', category: 'Data & Slump'},
 {name: 'INTERVALL', syntax: 'INTERVALL(min; max)', desc: 'Likformig fördelning mellan min och max', category: 'Osäkerhet', popular: true},
 {name: 'UNIFORM', syntax: 'UNIFORM(min; max)', desc: 'Engelskt alias för INTERVALL', category: 'Osäkerhet', aliasOf: 'INTERVALL'},
 {name: 'NORMAL', syntax: 'NORMAL(medel; std)', desc: 'Normalfördelning (klockkurva) med Monte Carlo', category: 'Osäkerhet', popular: true},
 {name: 'TRIANGEL', syntax: 'TRIANGEL(min; typisk; max)', desc: 'Trepunktsfördelning (min / typisk / max)', category: 'Osäkerhet'},
 {name: 'PERT', syntax: 'PERT(min; typisk; max)', desc: 'Viktad trepunktsfördelning för projektkalkyl', category: 'Osäkerhet'},
 {name: 'LOGNORMAL', syntax: 'LOGNORMAL(medel; std)', desc: 'Positiv skev fördelning med höger-svans', category: 'Osäkerhet'},
 {name: 'BERNOULLI', syntax: 'BERNOULLI(sannolikhet; [träff]; [miss])', desc: 'Binärt utfall (1/0 eller valfria belopp)', category: 'Osäkerhet'},
 {name: 'P10', syntax: 'P10(cell)', desc: '10:e percentilen (pessimistisk) för probabilistisk cell', category: 'Osäkerhet', popular: true},
 {name: 'P50', syntax: 'P50(cell)', desc: 'Medianen (50:e percentilen) för probabilistisk cell', category: 'Osäkerhet', popular: true},
 {name: 'P90', syntax: 'P90(cell)', desc: '90:e percentilen (optimistisk) för probabilistisk cell', category: 'Osäkerhet', popular: true},
 {name: 'PERCENTIL', syntax: 'PERCENTIL(cell; procent)', desc: 'Godtycklig percentil (t.ex. 25%) för probabilistisk cell', category: 'Osäkerhet'},
 {
  name: 'CHANS',
  syntax: 'CHANS(p; träff; [miss]) | CHANS(cell; villkor)',
  desc: 'Sannolikhetsutfall (60%; 100k; 0) eller sannolikhet för villkor (>0)',
  category: 'Osäkerhet',
  popular: true
 },
 {name: 'RISK', syntax: 'RISK(cell; [villkor])', desc: 'Sannolikhet att utfallet är negativt (standard <0)', category: 'Osäkerhet'},
 {
  name: 'KONTROLL',
  syntax: 'KONTROLL(villkor; [felmeddelande]; [okEtikett])',
  desc: 'Modellkontroll som verifierar antaganden (t.ex. kassa >= 0)',
  category: 'Kontroll',
  popular: true
 },
 {
  name: 'ASSERT',
  syntax: 'ASSERT(condition; [message]; [okLabel])',
  desc: 'Engelskt alias för KONTROLL',
  category: 'Kontroll',
  aliasOf: 'KONTROLL'
 },
 {
  name: 'TOSECONDS',
  syntax: 'TOSECONDS(cell_eller_tid)',
  desc: 'Extraherar återstående sekunder från timer, nedräkning, klocka eller tidssträng',
  category: 'Smarta objekt',
  popular: true
 },
 {
  name: 'SEKUNDER',
  syntax: 'SEKUNDER(cell_eller_tid)',
  desc: 'Svenskt alias för TOSECONDS',
  category: 'Smarta objekt',
  aliasOf: 'TOSECONDS'
 },
 {
  name: 'TOMINUTES',
  syntax: 'TOMINUTES(cell_eller_tid)',
  desc: 'Extraherar minuter från timer, nedräkning, klocka eller tidssträng',
  category: 'Smarta objekt'
 },
 {
  name: 'MINUTER',
  syntax: 'MINUTER(cell_eller_tid)',
  desc: 'Svenskt alias för TOMINUTES',
  category: 'Smarta objekt',
  aliasOf: 'TOMINUTES'
 },
 {
  name: 'TONUMBER',
  syntax: 'TONUMBER(cell_eller_text)',
  desc: 'Konverterar smart objekt, tid, text, valuta eller procent till rent tal',
  category: 'Smarta objekt',
  popular: true
 },
 {
  name: 'TAL',
  syntax: 'TAL(cell_eller_text)',
  desc: 'Svenskt alias för TONUMBER',
  category: 'Smarta objekt',
  aliasOf: 'TONUMBER'
 },
 {
  name: 'VALUE',
  syntax: 'VALUE(cell_or_text)',
  desc: 'Engelskt alias för TONUMBER',
  category: 'Smarta objekt',
  aliasOf: 'TONUMBER'
 },
 {
  name: 'VÄRDE',
  syntax: 'VÄRDE(cell_eller_text)',
  desc: 'Svenskt alias för TONUMBER',
  category: 'Smarta objekt',
  aliasOf: 'TONUMBER'
 },
 {
  name: 'TOTEXT',
  syntax: 'TOTEXT(cell)',
  desc: 'Returnerar visningstexten från ett smart objekt eller en cell',
  category: 'Smarta objekt'
 },
 {
  name: 'SMART',
  syntax: 'SMART(cell; [fält])',
  desc: 'Läser valfritt fält (seconds, running, done, votes, top, winner, state) ur ett smart objekt',
  category: 'Smarta objekt',
  popular: true
 },
 {
  name: 'OBJ',
  syntax: 'OBJ(cell; [fält])',
  desc: 'Kortalias för SMART',
  category: 'Smarta objekt',
  aliasOf: 'SMART'
 },
 {
  name: 'RÖSTER',
  syntax: 'RÖSTER(cell_eller_område)',
  desc: 'Summerar antal röster (itemMeta) för en cell eller ett cellintervall',
  category: 'Interaktion',
  popular: true
 },
 {
  name: 'VOTES',
  syntax: 'VOTES(range)',
  desc: 'Engelskt alias för RÖSTER',
  category: 'Interaktion',
  aliasOf: 'RÖSTER'
 },
 {
  name: 'GILLAR',
  syntax: 'GILLAR(cell_eller_område)',
  desc: 'Räknar antal gillanden (itemMeta) för en cell eller ett cellintervall',
  category: 'Interaktion',
  popular: true
 },
 {
  name: 'LIKES',
  syntax: 'LIKES(range)',
  desc: 'Engelskt alias för GILLAR',
  category: 'Interaktion',
  aliasOf: 'GILLAR'
 },
 {
  name: 'KOMMENTARER',
  syntax: 'KOMMENTARER(cell_eller_område)',
  desc: 'Räknar antal kommentarer (itemMeta) för en cell eller ett cellintervall',
  category: 'Interaktion',
  popular: true
 },
 {
  name: 'COMMENTS',
  syntax: 'COMMENTS(range)',
  desc: 'Engelskt alias för KOMMENTARER',
  category: 'Interaktion',
  aliasOf: 'KOMMENTARER'
 },
 {
  name: 'MÖTESTID',
  syntax: 'MÖTESTID(personRef; ["vecka"|"dag"|"månad"])',
  desc: 'Summerar mötestimmar från Outlook-kalendern med ReBAC-sekretess',
  category: 'Organisation & Tid',
  popular: true
 },
 {
  name: 'MEETING_HOURS',
  syntax: 'MEETING_HOURS(personRef; ["week"|"day"|"month"])',
  desc: 'Engelskt alias för MÖTESTID',
  category: 'Organisation & Tid',
  aliasOf: 'MÖTESTID'
 },
 {
  name: 'TILLGÄNGLIG',
  syntax: 'TILLGÄNGLIG(personEllerTeamRef; ["vecka"|"dag"|"månad"])',
  desc: 'Beräknar ledig kapacitet i timmar utifrån arbetsvecka minus mötestid',
  category: 'Organisation & Tid',
  popular: true
 },
 {
  name: 'AVAILABLE_HOURS',
  syntax: 'AVAILABLE_HOURS(personOrTeamRef; ["week"|"day"|"month"])',
  desc: 'Engelskt alias för TILLGÄNGLIG',
  category: 'Organisation & Tid',
  aliasOf: 'TILLGÄNGLIG'
 },
 {
  name: 'TEAMSTORLEK',
  syntax: 'TEAMSTORLEK(teamRef)',
  desc: 'Räknar antal aktiva medlemmar i ett Entra-team eller kontor',
  category: 'Organisation & Tid',
  popular: true
 },
 {
  name: 'TEAM_SIZE',
  syntax: 'TEAM_SIZE(teamRef)',
  desc: 'Engelskt alias för TEAMSTORLEK',
  category: 'Organisation & Tid',
  aliasOf: 'TEAMSTORLEK'
 },
 {
  name: 'KLARA',
  syntax: 'KLARA(Notes@Dokument; [rubrik])',
  desc: 'Räknar avbockade [x]-checklistor i ett Notes-dokument (Zero-Leak)',
  category: 'Notes',
  popular: true
 },
 {
  name: 'DONE',
  syntax: 'DONE(Notes@Doc; [heading])',
  desc: 'Engelskt alias för KLARA',
  category: 'Notes',
  aliasOf: 'KLARA'
 },
 {
  name: 'ATT_GÖRA',
  syntax: 'ATT_GÖRA(Notes@Dokument; [rubrik])',
  desc: 'Räknar öppna [ ]-checklistor i ett Notes-dokument (Zero-Leak)',
  category: 'Notes',
  popular: true
 },
 {
  name: 'TODO',
  syntax: 'TODO(Notes@Doc; [heading])',
  desc: 'Engelskt alias för ATT_GÖRA',
  category: 'Notes',
  aliasOf: 'ATT_GÖRA'
 },
 {
  name: 'PULS',
  syntax: 'PULS(Pulse@...; "fråga"; "fördelning"|"snitt"|"antal"|"p50")',
  desc: 'Läser live Pulse-svar och matar Monte Carlo-fördelning i Ark',
  category: 'Svit',
  popular: true
 },
 {
  name: 'PULSE',
  syntax: 'PULSE(Pulse@...; "question"; "distribution"|"avg"|"count"|"p50")',
  desc: 'Engelskt alias för PULS',
  category: 'Svit',
  aliasOf: 'PULS'
 },
 {
  name: 'BOARD',
  syntax: 'BOARD(Board@...; "Sektion"; "summa:budget"|"antal"|"röster"|"gillar")',
  desc: 'Aggregerar live från Board-sektioner, lappar och itemMeta',
  category: 'Svit',
  popular: true
 },
 {
  name: 'LINS',
  syntax: 'LINS(dsl; ["antal"|"unika"|"totala"|"procent"|"mål"|"sammanfattning"])',
  desc: 'Utvärderar en Concept-DSL-lins med Zero-Leak ReBAC',
  category: 'Mål & Lins',
  popular: true
 },
 {
  name: 'LENS',
  syntax: 'LENS(dsl; [metric])',
  desc: 'Engelskt alias för LINS',
  category: 'Mål & Lins',
  aliasOf: 'LINS'
 },
 {
  name: 'HÄNDELSER',
  syntax: 'HÄNDELSER(dslEllerTagg; ["antal"|"unika"|"totala"|"senaste"|"sammanfattning"])',
  desc: 'Räknar och summerar händelser från Concept-DSL med Zero-Leak ReBAC',
  category: 'Mål & Lins',
  popular: true
 },
 {
  name: 'EVENTS',
  syntax: 'EVENTS(dslOrTag; [metric])',
  desc: 'Engelskt alias för HÄNDELSER',
  category: 'Mål & Lins',
  aliasOf: 'HÄNDELSER'
 },
 {
  name: 'DELTAGARE',
  syntax: 'DELTAGARE(dslEllerTagg; ["unika"|"totala"])',
  desc: 'Räknar unika eller totala deltagare över matchade händelser',
  category: 'Mål & Lins',
  popular: true
 },
 {
  name: 'PARTICIPANTS',
  syntax: 'PARTICIPANTS(dslOrTag; ["unique"|"total"])',
  desc: 'Engelskt alias för DELTAGARE',
  category: 'Mål & Lins',
  aliasOf: 'DELTAGARE'
 },
 {
  name: 'ATTENDEES',
  syntax: 'ATTENDEES(dslOrTag; ["unique"|"total"])',
  desc: 'Engelskt alias för DELTAGARE',
  category: 'Mål & Lins',
  aliasOf: 'DELTAGARE'
 }
]);

/** Matcha formelfunktioner och namngivna områden för autocomplete vid markörpositionen. */
export function matchFormulaAutocomplete(input, cursorPos = null, namedRanges = []) {
 const str = String(input ?? '');
 if (!str.startsWith('=')) return null;
 const pos = Math.max(0, Math.min(str.length, cursorPos === null || cursorPos === undefined ? str.length : Math.trunc(Number(cursorPos) || 0)));
 if (pos === 0) return null;

 // Kontrollera att markören inte står inuti en strängliteral "..."
 let inQuotes = false;
 for (let i = 1; i < pos; i++) {
  if (str[i] === '"') inQuotes = !inQuotes;
 }
 if (inQuotes) return null;

 const delimiters = '=();,+-*/^&<> \t\n';
 let tokenStart = pos;
 while (tokenStart > 1 && !delimiters.includes(str[tokenStart - 1])) {
  tokenStart--;
 }
 const query = str.slice(tokenStart, pos);
 if (query.startsWith("'") || query.startsWith('"')) return null;

 // Visa populära funktioner direkt när man skriver '=' utan tecken än
 if (!query) {
  if (tokenStart !== 1 || pos !== 1) return null;
  const items = ARK_FUNCTION_CATALOG.filter(f => f.popular)
   .slice(0, 10)
   .map(f => ({
    name: f.name,
    syntax: f.syntax,
    desc: f.desc,
    kind: 'func',
    insertText: `${f.name}(`
   }));
  return {tokenStart: 1, tokenEnd: 1, query: '', items};
 }

 // Ignorera rena tal eller uppenbara cellreferenser med radnummer (t.ex. C2, $B$4)
 if (/^[0-9.,]+$/.test(query) || /^\$?[A-Za-z]{1,4}\$?[1-9][0-9]*$/.test(query)) {
  return null;
 }

 const upperQ = query.toUpperCase();
 const fnEntries = ARK_FUNCTION_CATALOG.map(f => ({
  name: f.name,
  syntax: f.syntax,
  desc: f.desc,
  kind: 'func',
  insertText: `${f.name}(`,
  isAlias: Boolean(f.aliasOf)
 }));
 const rangeEntries = (Array.isArray(namedRanges) ? namedRanges : [])
  .filter(nr => nr?.name)
  .map(nr => ({
   name: String(nr.name),
   syntax: `${nr.name} -> ${nr.range || ''}`,
   desc: nr.kind === 'kpi' ? 'Namngivet KPI-område' : 'Namngivet område',
   kind: 'range',
   insertText: String(nr.name),
   isAlias: false
  }));

 const all = [...fnEntries, ...rangeEntries];
 const prefix = [];
 const sub = [];
 for (const item of all) {
  const up = item.name.toUpperCase();
  if (up.startsWith(upperQ)) prefix.push(item);
  else if (up.includes(upperQ)) sub.push(item);
 }
 prefix.sort((a, b) => Number(a.isAlias) - Number(b.isAlias) || a.name.localeCompare(b.name, 'sv'));
 sub.sort((a, b) => Number(a.isAlias) - Number(b.isAlias) || a.name.localeCompare(b.name, 'sv'));
 const items = [...prefix, ...sub].slice(0, 10);
 return items.length ? {tokenStart, tokenEnd: pos, query, items} : null;
}
