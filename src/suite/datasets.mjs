// Syntetiska svenska referensdata, deterministisk PRNG (mulberry32) och Consid | Sample-scheman.

/** FNV-1a 32-bitars hash för deterministiska frön från strängar. */
export function fnv1a32(input) {
 const s = String(input ?? '');
 let h = 0x811c9dc5;
 for (let i = 0; i < s.length; i++) {
  h ^= s.charCodeAt(i);
  h = Math.imul(h, 0x01000193);
 }
 return h >>> 0;
}

/** Deterministisk 32-bitars mulberry32 PRNG. */
/**
 * Skapar deterministisk PRNG utifrån sträng- eller talfrö.
 * @param {string | number} [seed]
 */
export function createPrng(seed = 'ark_seed') {
 let a = typeof seed === 'number' && Number.isFinite(seed) ? seed >>> 0 : fnv1a32(String(seed ?? 'ark_seed'));
 if (a === 0) a = 0x9e3779b9;
 const next = () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
 const int = (min, max) => {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + Math.floor(next() * (hi - lo + 1));
 };
 const float = (min, max, decimals = 2) => {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const factor = 10 ** Math.max(0, Math.min(6, decimals));
  return Math.round((lo + next() * (hi - lo)) * factor) / factor;
 };
 const pick = arr => (Array.isArray(arr) && arr.length ? arr[Math.floor(next() * arr.length)] : undefined);
 const shuffle = arr => {
  const copy = [...(arr || [])];
  for (let i = copy.length - 1; i > 0; i--) {
   const j = Math.floor(next() * (i + 1));
   [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
 };
 const sample = (arr, count = 1) => shuffle(arr).slice(0, Math.max(0, count));
 return {next, int, float, pick, sample, shuffle};
}

/** Härled ett stabilt cell-specifikt frö utifrån dokumentets frö, blad, cellkoordinat och salt. */
export function deriveCellSeed(docSeed, sheetId, cellKey, salt = '') {
 return fnv1a32(`${docSeed ?? 'ark_seed'}::${sheetId ?? 'sheet_1'}::${cellKey ?? 'A1'}::${salt ?? ''}`);
}

const RAW_FIRST_NAMES =
 'Agnes,Aida,Albin,Alex,Alexander,Alexandra,Alfons,Alice,Alicia,Alma,Alva,Alvin,Amanda,Amelie,Amira,Anders,Andreas,Anette,Angelica,Anja,Anna,Anneli,Annika,Anton,Aron,Arvid,Asta,Astrid,August,Axel,' +
 'Barbro,Beatrice,Bengt,Benjamin,Bertil,Birgitta,Björn,Bo,Börje,Camilla,Carl,Carina,Caroline,Casper,Catarina,Cecilia,Charlie,Charlotte,Christian,Christoffer,Clara,Cornelia,Dag,Dan,Daniel,David,Dennis,Disa,Ebba,Eddie,' +
 'Edith,Edvin,Einar,Elias,Elin,Elina,Elisabeth,Elise,Ella,Ellen,Elliot,Elsa,Elvira,Emil,Emilia,Emma,Emmy,Enar,Erik,Erika,Erland,Ester,Eva,Evelina,Fabian,Fanny,Felix,Filip,Filippa,Folke,' +
 'Frank,Fredrik,Freja,Frida,Gabriel,Gabriella,Georg,Göran,Gösta,Greta,Gunilla,Gunnar,Gustaf,Gustav,Hampus,Hanna,Hannah,Hans,Harald,Harry,Hedda,Hedvig,Helena,Henrik,Herman,Hilda,Hilma,Hugo,Ida,Inez,' +
 'Ingemar,Inger,Ingrid,Iris,Isak,Isabelle,Ivan,Ivar,Jacob,Jakob,Jan,Jannike,Jenny,Jesper,Joakim,Joel,Johan,Johanna,John,Jonas,Jonathan,Josefin,Josefine,Jörgen,Julia,Julian,Kajsa,Karin,Karl,Karolina,' +
 'Kasper,Katarina,Kerstin,Kevin,Klara,Klas,Knut,Kristian,Kristina,Kristoffer,Lars,Lasse,Leif,Lennart,Leo,Leon,Liam,Linn,Linnéa,Lisa,Lisen,Liv,Loke,Lotta,Louise,Lova,Love,Lucas,Ludvig,Lukas,' +
 'Madeleine,Magdalena,Magnus,Maja,Malin,Malte,Marcus,Margareta,Maria,Marianne,Marie,Marielle,Markus,Martin,Mathilda,Matilda,Mats,Matteo,Mattias,Max,Meja,Melker,Melvin,Mia,Mikael,Mikaela,Mille,Milo,Mimmi,Minna,' +
 'Miriam,Moa,Mohamed,Molly,Mona,Monika,Mårten,Natalie,Nathalie,Nellie,Niclas,Nils,Noah,Nora,Nova,Odd,Ola,Oliver,Olivia,Olle,Olof,Omar,Oscar,Oskar,Ossian,Ove,Pelle,Per,Pernilla,Peter,' +
 'Petra,Philip,Pia,Pontus,Ragnar,Rasmus,Rebecka,Rickard,Rikard,Robert,Robin,Roger,Roland,Rolf,Ronja,Rune,Rut,Saga,Sam,Samuel,Sandra,Sanna,Sara,Sebastian,Selma,Signe,Sigrid,Sigurd,Simon,Siri,' +
 'Sixten,Sofia,Sofie,Sonja,Stefan,Stella,Sten,Stig,Stina,Sture,Sune,Susanne,Sven,Tage,Teodor,Therese,Thomas,Tilda,Tilde,Tim,Tindra,Tove,Tuva,Ulf,Ulla,Ulrika,Valdemar,Valter,Vera,Veronika,' +
 'Victor,Victoria,Vidar,Viggo,Viktor,Viktoria,Vilgot,Vilhelm,Ville,Vilma,Vincent,Viola,Viveka,Walter,Wilgot,Wilhelm,William,Wilma,Yasmine,Ylva,Åke,Åsa,Örjan';

export const SV_FIRST_NAMES = Object.freeze([
 ...new Set(
  RAW_FIRST_NAMES.split(',')
   .map(s => s.trim())
   .filter(Boolean)
 )
]);

const RAW_LAST_NAMES =
 'Abrahamsson,Adolfsson,Ahlin,Ahlström,Almgren,Almquist,Almqvist,Andersson,Andreasson,Arvidsson,Asplund,Axelsson,Backman,Berg,Berggren,Berglund,Bergman,Bergqvist,Bergström,Björk,Björklund,Björkman,Blom,Blomqvist,Boman,Borg,Boström,Bredberg,Broman,Carlsson,' +
 'Dahl,Dahlberg,Dahlin,Dahlqvist,Danielsson,Ek,Eklund,Ekström,Eliasson,Engberg,Englund,Engström,Enqvist,Ericsson,Eriksson,Erlandsson,Fagerström,Falk,Forsberg,Forslund,Forsman,Fransson,Fredriksson,Fridh,Frisk,Granath,Granberg,Granqvist,Gunnarsson,Gustafsson,' +
 'Haglund,Hagman,Hallberg,Hallgren,Hallström,Hammar,Hansson,Hedberg,Hedlund,Hedman,Hedström,Hellberg,Hellgren,Hellström,Henriksson,Hermansson,Holm,Holmberg,Holmgren,Holmqvist,Holmström,Håkansson,Högberg,Höglund,Isaksson,Jakobsson,Jansson,Jernberg,Johansson,Johnsson,' +
 'Jonasson,Jonsson,Jönsson,Karlsson,Kempe,Kihlberg,Kling,Knutsson,Krantz,Källström,Larsson,Lennartsson,Lilja,Lind,Lindahl,Lindberg,Lindblad,Lindbom,Lindell,Lindén,Lindgren,Lindholm,Lindqvist,Lindström,Ljung,Ljungberg,Ljunggren,Ljungqvist,Lofdahl,Lund,' +
 'Lundberg,Lundgren,Lundin,Lundmark,Lundqvist,Lundström,Löfgren,Löfstedt,Magnusson,Malm,Malmberg,Malmström,Marklund,Martinsson,Mattsson,Melin,Moberg,Molin,Månsson,Mårtensson,Nilsson,Norberg,Nord,Nordberg,Nordgren,Nordin,Nordlund,Nordqvist,Nordström,Norén,' +
 'Norling,Nyberg,Nygren,Nylander,Nylund,Nyman,Nyqvist,Nyström,Ohlsson,Olofsson,Olsson,Oskarsson,Ottosson,Palm,Palmqvist,Persson,Petersson,Pettersson,Pålsson,Qvist,Rasmusson,Renström,Ring,Roos,Rosén,Rosenberg,Rosendahl,Rosengren,Runesson,Rydberg,' +
 'Rydén,Rönnberg,Sandberg,Sandell,Sandgren,Sandin,Sandqvist,Sandström,Sjöberg,Sjögren,Sjöholm,Sjölander,Sjölund,Sjöqvist,Sjöstrand,Sjöström,Skog,Skoglund,Sköld,Solberg,Stenberg,Stenström,Strand,Strandberg,Ström,Strömberg,Sundberg,Sundin,Sundqvist,Sundström,' +
 'Svahn,Svanberg,Svensson,Söderberg,Södergren,Söderholm,Söderlund,Söderman,Söderqvist,Söderström,Thornberg,Thulin,Tornqvist,Törnqvist,Viklund,Vikström,Vesterberg,Wahlgren,Wahlqvist,Wahlström,Wall,Wallberg,Wallin,Wallström,Wester,Westerberg,Westerlund,Wiberg,Wickström,Wiklund,Wikström,Åberg,Åhlund,Åkerman,Åkesson,Ålund,Åström,Öberg,Östberg,Österberg,Östlund';

export const SV_LAST_NAMES = Object.freeze([
 ...new Set(
  RAW_LAST_NAMES.split(',')
   .map(s => s.trim())
   .filter(Boolean)
 )
]);

export const SV_CITIES = Object.freeze(
 'Stockholm,Göteborg,Malmö,Jönköping,Linköping,Uppsala,Örebro,Västerås,Lund,Helsingborg,Norrköping,Umeå,Gävle,Borås,Sundsvall,Halmstad,Växjö,Karlstad,Kalmar,Karlskrona,Skövde,Trollhättan,Luleå,Östersund,Falun,Borlänge,Nyköping,Kristianstad,Varberg,Trelleborg,Skellefteå,Uddevalla,Örnsköldsvik,Kungsbacka,Mölndal,Södertälje,Eskilstuna,Visby,Lidingö,Solna,Täby,Nacka,Ängelholm,Alingsås,Enköping,Värnamo,Ystad,Piteå,Kiruna,Motala'.split(
  ','
 )
);

export const SV_ROLES = Object.freeze(
 'Systemutvecklare,Senior utvecklare,Tech Lead,Lösningsarkitekt,UX-designer,UI-designer,Projektledare,Produktägare,Scrum Master,Data Engineer,Data Scientist,DevOps-ingenjör,Molnarkitekt,Säkerhetsspecialist,Kvalitetssäkrare,Testledare,Fullstackutvecklare,Frontendutvecklare,Backendutvecklare,Mobilutvecklare,AI-specialist,Verksamhetskonsult,Agile Coach,Design Lead,Integrationsarkitekt,Plattformsingenjör,BI-utvecklare,Systemanalytiker,Team Lead,Kundansvarig,Leveransledare,Service Designer,Tillgänglighetsspecialist,Innehållsstrateg,Teknisk skribent,Release Manager'.split(
  ','
 )
);

export const SV_CUSTOMERS = Object.freeze(
 'Nordvik Energi AB,Kronborg Logistik,Fjordkraft Industri,Skandia Verkstad,Södermalms Fastigheter,Vättern MedTech,Baltic Maritim AB,Svea Infrastruktur,Kalmarsund Hälsa,Bergslagen Skog & Trä,Polstjärnan Handel,Lysekil Marinprodukter,Dalälven Vattenkraft,Norrsken Telecom,Mälardalen Mobility,Almhult Designhus,Sigtuna Finanspartner,Öresund Pharma AB,Götakanal Rederi,Tundra Automation,Klarälven Papper,Luleå Stålteknik,Sörmland Livsmedel,Höglandet Maskin,Skåne Ekologiska,Riksbyggen Demo AB,Västkust Kemi,Siljan Trävaror,Umeå Bioteknik,Kattegat Frakt,Vasa Spelstudio,Bråvalla Elektronik,Storsjön Turism,Kungsängen Mejeri,Nordic Sample Foods,Svalan Försäkring,Klippan Förpackning,Fyrklövern Energi,Mjölby Sensorer,Birka Digital AB'.split(
  ','
 )
);

export const SV_PROJECTS = Object.freeze(
 'Kundportal NextGen,Molnmigrering 2026,AI-assistent Kundservice,Orderflöde Automatisering,Dataplattform Q3,Designsystem Harmony,Säkerhetslyft IAM,Mobilapp Leverans,ERP-integration Steg 2,Självservice Faktura,Prognosmotor Drift,API-gateway Konsolidering,Realtidsanalys Lager,Tillgänglighet WCAG 2.2,Onboarding Express,Medarbetarportal V2,Hållbarhetsrapport Live,Prestandalyft Kassa,Telemetri & Larm,Digital Signering,Kvalitetshub Nord,Konfigurator B2B,Bokningsmotor Webb,DevSecOps Pipeline'.split(
  ','
 )
);

export const SV_MONTHS_SV = Object.freeze('Januari,Februari,Mars,April,Maj,Juni,Juli,Augusti,September,Oktober,November,December'.split(','));
export const SV_MONTHS_SHORT_SV = Object.freeze('Jan,Feb,Mar,Apr,Maj,Jun,Jul,Aug,Sep,Okt,Nov,Dec'.split(','));
export const SV_WEEKDAYS_SV = Object.freeze('Måndag,Tisdag,Onsdag,Torsdag,Fredag,Lördag,Söndag'.split(','));
export const SV_WEEKDAYS_SHORT_SV = Object.freeze('Mån,Tis,Ons,Tor,Fre,Lör,Sön'.split(','));
export const SV_QUARTERS = Object.freeze(['Q1', 'Q2', 'Q3', 'Q4']);
export const SV_STATUS_LIST = Object.freeze(['Klart', 'Pågår', 'Att göra', 'Blockerad']);
export const SV_SALES_STAGES = Object.freeze(['Kvalificerad', 'Offert skickad', 'Förhandling', 'Vunnen']);
export const SV_SENIORITY = Object.freeze(['Junior', 'Medior', 'Senior', 'Principal']);
export const SV_LOREM_WORDS = Object.freeze(
 'leverans,sprint,arkitektur,effekt,strategi,workshop,roadmap,kundvärde,plattform,iteration,modul,flöde,kvalitet,analys,synk,release,milstolpe,tillväxt,samverkan,insikt'.split(
  ','
 )
);
export const SV_LOREM_SENTENCES = Object.freeze([
 'Fokus på snabb leverans och tydliga milstolpar i Q3.',
 'Workshop genomförd med produktteamet och design.',
 'Verifierad arkitektur inför produktionssättning.',
 'Löpande avstämning med kund varje torsdag.',
 'Automatiserad kvalitetssäkring på plats i pipelinen.',
 'Prioriterad backlog för kommande tvåveckorssprint.'
]);

const ASCII_FOLD = s =>
 String(s || '')
  .toLowerCase()
  .replace(/å|ä/g, 'a')
  .replace(/ö/g, 'o')
  .replace(/é/g, 'e')
  .replace(/[^a-z0-9]/g, '');

export function buildSyntheticEmail(firstName, lastName, domain = 'sample.se') {
 const f = ASCII_FOLD(firstName) || 'namn';
 const l = ASCII_FOLD(lastName) || 'exempel';
 return `${f}.${l}@${domain}`;
}

/** Välj ett syntetiskt svenskt värde från given kategori med hjälp av PRNG. */
export function pickSyntheticValue(category, prng) {
 const cat = String(category || '')
  .trim()
  .toLowerCase();
 if (cat === 'förnamn' || cat === 'fornamn' || cat === 'first_name') return prng.pick(SV_FIRST_NAMES);
 if (cat === 'efternamn' || cat === 'last_name') return prng.pick(SV_LAST_NAMES);
 if (cat === 'namn' || cat === 'name' || cat === 'person' || cat === 'person_name') {
  return `${prng.pick(SV_FIRST_NAMES)} ${prng.pick(SV_LAST_NAMES)}`;
 }
 if (cat === 'stad' || cat === 'ort' || cat === 'city') return prng.pick(SV_CITIES);
 if (cat === 'roll' || cat === 'role') return prng.pick(SV_ROLES);
 if (cat === 'kund' || cat === 'företag' || cat === 'foretag' || cat === 'company' || cat === 'org') {
  return prng.pick(SV_CUSTOMERS);
 }
 if (cat === 'projekt' || cat === 'project') return prng.pick(SV_PROJECTS);
 if (cat === 'status') return prng.pick(SV_STATUS_LIST);
 if (cat === 'lorem' || cat === 'text' || cat === 'kommentar') return prng.pick(SV_LOREM_SENTENCES);
 if (cat === 'epost' || cat === 'e-post' || cat === 'email') {
  return buildSyntheticEmail(prng.pick(SV_FIRST_NAMES), prng.pick(SV_LAST_NAMES));
 }
 if (cat === 'telefon' || cat === 'phone') {
  const d2 = String(prng.int(10, 99));
  const d3 = String(prng.int(10, 99));
  return `070-000 ${d2} ${d3}`;
 }
 if (cat === 'månad' || cat === 'manad' || cat === 'month') return prng.pick(SV_MONTHS_SV);
 if (cat === 'kvartal' || cat === 'quarter') return prng.pick(SV_QUARTERS);
 return null;
}

/** Officiella scheman för Consid | Sample (100% syntetiska demodata). */
export const SAMPLE_SCHEMAS = Object.freeze([
 {
  id: 'konsulter',
  label: 'Konsultbeläggning',
  description: 'Syntetiska konsulter med roll, ort, beläggning, timpris och månatlig intäktsformel.',
  defaultRows: 12,
  columns: [
   {title: 'Namn', type: 'text', width: 170},
   {title: 'Roll', type: 'text', width: 170},
   {title: 'Ort', type: 'text', width: 120},
   {title: 'Beläggning', type: 'percent', decimals: 0, width: 110},
   {title: 'Timpris', type: 'currency', currency: 'SEK', decimals: 0, width: 115},
   {title: 'Intäkt/mån', type: 'currency', currency: 'SEK', decimals: 0, width: 135},
   {title: 'Status', type: 'status', width: 115}
  ]
 },
 {
  id: 'försäljning',
  label: 'Försäljningspipeline',
  description: 'Fiktiva kundaffärer med kontaktperson, affärsvärde, sannolikhet och vägt värde.',
  defaultRows: 12,
  columns: [
   {title: 'Kund', type: 'text', width: 185},
   {title: 'Kontakt', type: 'text', width: 160},
   {title: 'Ort', type: 'text', width: 115},
   {title: 'Affärsvärde', type: 'currency', currency: 'SEK', decimals: 0, width: 135},
   {title: 'Sannolikhet', type: 'percent', decimals: 0, width: 115},
   {title: 'Vägt värde', type: 'currency', currency: 'SEK', decimals: 0, width: 135},
   {title: 'Fas', type: 'status', width: 135}
  ]
 },
 {
  id: 'projekt',
  label: 'Projektportfölj',
  description: 'Syntetiska projekt med ansvarig, kund, budget, utfall och automatisk avvikelse.',
  defaultRows: 10,
  columns: [
   {title: 'Projekt', type: 'text', width: 195},
   {title: 'Ansvarig', type: 'text', width: 155},
   {title: 'Kund', type: 'text', width: 175},
   {title: 'Budget', type: 'currency', currency: 'SEK', decimals: 0, width: 125},
   {title: 'Utfall', type: 'currency', currency: 'SEK', decimals: 0, width: 125},
   {title: 'Avvikelse', type: 'currency', currency: 'SEK', decimals: 0, width: 125},
   {title: 'Status', type: 'status', width: 115}
  ]
 },
 {
  id: 'hr',
  label: 'Team & kompetens',
  description: 'Syntetisk medarbetarlista med roll, kontor, ålder, senioritet och startdatum.',
  defaultRows: 12,
  columns: [
   {title: 'Namn', type: 'text', width: 170},
   {title: 'Roll', type: 'text', width: 175},
   {title: 'Ort', type: 'text', width: 120},
   {title: 'Ålder', type: 'number', decimals: 0, width: 85},
   {title: 'Senioritet', type: 'text', width: 110},
   {title: 'Startdatum', type: 'date', width: 115},
   {title: 'Aktiv', type: 'checkbox', width: 84}
  ]
 },
 {
  id: 'ekonomi_q1_q4',
  label: 'Kvartalsbudget Q1–Q4',
  description: 'Kvartalsuppdelade kostnadsposter med helårssumma (=SUMMA) och kvartalssnitt (=MEDEL).',
  defaultRows: 8,
  columns: [
   {title: 'Kostnadspost', type: 'text', width: 190},
   {title: 'Q1', type: 'currency', currency: 'SEK', decimals: 0, width: 115},
   {title: 'Q2', type: 'currency', currency: 'SEK', decimals: 0, width: 115},
   {title: 'Q3', type: 'currency', currency: 'SEK', decimals: 0, width: 115},
   {title: 'Q4', type: 'currency', currency: 'SEK', decimals: 0, width: 115},
   {title: 'Helår', type: 'currency', currency: 'SEK', decimals: 0, width: 130},
   {title: 'Snitt', type: 'currency', currency: 'SEK', decimals: 0, width: 120}
  ]
 },
 {
  id: 'event_deltagare',
  label: 'Eventdeltagare',
  description: 'Syntetisk deltagarlista med organisation, ort, @sample.se-adress och bekräftelse.',
  defaultRows: 15,
  columns: [
   {title: 'Namn', type: 'text', width: 165},
   {title: 'Organisation', type: 'text', width: 185},
   {title: 'Ort', type: 'text', width: 115},
   {title: 'E-post', type: 'text', width: 215},
   {title: 'Anmäld', type: 'date', width: 115},
   {title: 'Roll', type: 'text', width: 155},
   {title: 'Bekräftad', type: 'checkbox', width: 95}
  ]
 }
]);

const COST_ITEMS = Object.freeze([
 'Molndrift & Infrastruktur',
 'Licenser & Verktyg',
 'Kompetensutveckling',
 'Rekrytering & Employer Brand',
 'Marknadsföring & Event',
 'Kontor & Arbetsmiljö',
 'Kundaktiviteter',
 'Rådgivning & Revision',
 'Hårdvara & Utrustning',
 'Resor & Konferenser',
 'Säkerhet & Compliance',
 'Innovationslabb'
]);

const SCHEMA_ALIASES = Object.freeze({
 konsulter: 'konsulter',
 konsult: 'konsulter',
 forsaljning: 'försäljning',
 försäljning: 'försäljning',
 sälj: 'försäljning',
 sales: 'försäljning',
 projekt: 'projekt',
 hr: 'hr',
 team: 'hr',
 ekonomi: 'ekonomi_q1_q4',
 ekonomi_q1_q4: 'ekonomi_q1_q4',
 budget: 'ekonomi_q1_q4',
 event: 'event_deltagare',
 event_deltagare: 'event_deltagare',
 deltagare: 'event_deltagare'
});

/** Slå upp kanoniskt schema-id från användarens namn eller alias. */
export function resolveSampleSchema(schemaId) {
 const key = String(schemaId || 'konsulter')
  .trim()
  .toLowerCase();
 const canonical = SCHEMA_ALIASES[key] || key;
 return SAMPLE_SCHEMAS.find(s => s.id === canonical) || null;
}

/** Generera ett komplett, deterministiskt Consid | Sample-dataset (inklusive rubrikrad + N datarader). */
export function generateSampleSchemaRows(schemaId = 'konsulter', {rows = null, seed = 'consid_sample_v1', startRow = 0} = {}) {
 const schema = resolveSampleSchema(schemaId);
 if (!schema) return null;
 const count = Math.max(1, Math.min(200, Math.trunc(Number(rows) || schema.defaultRows)));
 const prng = createPrng(`${seed}::${schema.id}`);
 const headers = schema.columns.map(c => c.title);
 const outRows = [headers];

 for (let i = 0; i < count; i++) {
  const excelRow = startRow + i + 2; // rad 1 är rubrik vid startRow = 0
  const first = prng.pick(SV_FIRST_NAMES);
  const last = prng.pick(SV_LAST_NAMES);
  const fullName = `${first} ${last}`;
  const city = prng.pick(SV_CITIES);
  const role = prng.pick(SV_ROLES);
  const customer = prng.pick(SV_CUSTOMERS);

  if (schema.id === 'konsulter') {
   const util = (prng.int(65, 100) / 100).toFixed(2);
   const rate = String(prng.int(9, 16) * 100 + 50);
   outRows.push([fullName, role, city, util, rate, `=D${excelRow}*E${excelRow}*160`, prng.pick(['Klart', 'Pågår', 'Att göra'])]);
  } else if (schema.id === 'försäljning') {
   const value = String(prng.int(15, 240) * 10000);
   const prob = (prng.int(2, 9) * 0.1).toFixed(2);
   outRows.push([customer, fullName, city, value, prob, `=D${excelRow}*E${excelRow}`, prng.pick(SV_SALES_STAGES)]);
  } else if (schema.id === 'projekt') {
   const proj = `${prng.pick(SV_PROJECTS)}${count > SV_PROJECTS.length ? ` #${i + 1}` : ''}`;
   const budget = prng.int(25, 180) * 10000;
   const outcome = Math.round((budget * prng.float(0.82, 1.12, 2)) / 1000) * 1000;
   outRows.push([proj, fullName, customer, String(budget), String(outcome), `=E${excelRow}-D${excelRow}`, prng.pick(SV_STATUS_LIST)]);
  } else if (schema.id === 'hr') {
   const age = String(prng.int(25, 61));
   const year = prng.int(2018, 2025);
   const month = String(prng.int(1, 12)).padStart(2, '0');
   const day = String(prng.int(1, 28)).padStart(2, '0');
   outRows.push([fullName, role, city, age, prng.pick(SV_SENIORITY), `${year}-${month}-${day}`, prng.next() > 0.12 ? 'true' : 'false']);
  } else if (schema.id === 'ekonomi_q1_q4') {
   const label = COST_ITEMS[i % COST_ITEMS.length] + (i >= COST_ITEMS.length ? ` (${Math.floor(i / COST_ITEMS.length) + 1})` : '');
   const base = prng.int(4, 24) * 10000;
   const q = [0, 1, 2, 3].map(() => String(Math.round((base * prng.float(0.85, 1.2, 2)) / 1000) * 1000));
   outRows.push([label, q[0], q[1], q[2], q[3], `=SUMMA(B${excelRow}:E${excelRow})`, `=MEDEL(B${excelRow}:E${excelRow})`]);
  } else if (schema.id === 'event_deltagare') {
   const month = String(prng.int(9, 11)).padStart(2, '0');
   const day = String(prng.int(1, 28)).padStart(2, '0');
   outRows.push([fullName, customer, city, buildSyntheticEmail(first, last), `2026-${month}-${day}`, role, prng.next() > 0.2 ? 'true' : 'false']);
  }
 }

 return {
  id: schema.id,
  label: schema.label,
  description: schema.description,
  synthetic: true,
  columns: schema.columns,
  headers,
  rows: outRows,
  tableOptions: {name: schema.label, bandedRows: true, showTotalsRow: true}
 };
}
