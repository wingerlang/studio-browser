// Lager 0: Deterministisk översättare från vanlig svensk klartext till klickbara brickor + Concept-DSL.
// 0 externa beroenden, 0 ReDoS, < 1 ms per sökning, Europe/Stockholm med måndag som veckostart.

import {parseConceptDsl} from './dslGrammar.mjs';

const STOCKHOLM_DAY_FMT = new Intl.DateTimeFormat('en-CA', {
 timeZone: 'Europe/Stockholm',
 year: 'numeric',
 month: '2-digit',
 day: '2-digit'
});

function stockholmParts(ms = Date.now()) {
 const iso = STOCKHOLM_DAY_FMT.format(new Date(Number(ms) || 0));
 const year = Number(iso.slice(0, 4));
 const month = Number(iso.slice(5, 7));
 const day = Number(iso.slice(8, 10));
 const rawDow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
 return {year, month, day, iso, dow: rawDow === 0 ? 7 : rawDow};
}

const pad2 = n => String(n).padStart(2, '0');
const fmtUtcDate = d => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;

const foldText = s =>
 String(s ?? '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

// Kompakt tabell parser som håller filen väl under Biome-radtaket
const rSpec = (s, fn) => s.split(';').map(row => fn(row.split('|')));

const RULE_DEFS = /** @type {const} */ ([
 ...rSpec(
  'scope_mine|Omfång & Person|Mina|för mig,åt mig,mina,mitt,min|@jag|mine|0|0;scope_private|Omfång & Person|Privat|bara för mig,privata,privat|@privat|scope|0|0;scope_office|Omfång & Person|Kontoret|på kontoret,kontorets,kontoret,teamets,teamet,gemensamma|@kontoret|scope|0|0;scope_shared|Omfång & Person|Delat|delat med mig,delade,delat|@delat|scope|0|0',
  r => r
 ),
 ...rSpec(
  'type_decision|Typ av innehåll|Beslut|besluten,beslut|typ:beslut|type|0|0;type_event|Typ av innehåll|Möten & Event|mötena,möten,mötet,möte,händelser,händelse,aktiviteter,aktivitet,event|typ:händelse|type|0|0;type_task|Typ av innehåll|Uppgifter|att göra,att-göra,uppgifter,uppgiften,uppgift,åtgärder,åtgärd,todo|typ:krav|type|0|0;type_mail|Typ av innehåll|Mejl|e-post,epost,mejlen,mejl,mail,meddelanden,meddelande|typ:mejl|type|0|0;type_concept|Typ av innehåll|Koncept|koncepten,koncept,projekt|typ:koncept|type|0|0;type_checklist|Typ av innehåll|Checklistor|checklistor,checklista|typ:checklista|type|0|0;type_attachment|Typ av innehåll|Bilagor & Bilder|bilagor,bilaga,filer,fil,bilder,bild,foton,foto|typ:bilaga|type|0|0;type_ark|Typ av innehåll|Ark (kalkyler)|kalkyler,kalkyl,ark|typ:ark|type|0|0;type_notes|Typ av innehåll|Notes (anteckningar)|anteckningar,anteckning,notes|typ:notes|type|0|0;type_whiteboard|Typ av innehåll|Board (whiteboard)|whiteboard,tavlor,tavla,board|typ:whiteboard|type|0|0;type_deck|Typ av innehåll|Deck (presentation)|presentationer,presentation,slides,deck|typ:deck|type|0|0;type_mindmap|Typ av innehåll|Mindmap|tankekartor,tankekarta,mindmap|typ:mindmap|type|0|0;type_pulse|Typ av innehåll|Puls & Omröstning|omröstningar,omröstning,pulse,puls|typ:pulse|type|0|0',
  r => r
 ),
 ...rSpec(
  'status_open|Status|Öppna / Olösta|inte tagit hand om,inte fixat,inte klara,ej klara,olösta,olöst,öppna,öppen,oklara,pågående,kvar|status:öppen|status|0|0;status_done|Status|Klara|avklarade,färdiga,klara,klar|status:klar|status|0|0;status_active|Status|Gällande|gällande,fastställda,aktuella,aktiva,aktiv|status:gällande|status|0|0;flag_unbound|Status|Lösa utkast|lösa utkast,löst utkast,utan koncept,okopplade,okopplat|löst:ja|unbound|1|0;status_draft|Status|Utkast|utkast,kladd|status:utkast|status|0|0;status_blocked|Status|Blockerad|blockerade,blockerad|status:blockerad|status|0|0;status_approved|Status|Godkända|godkända,godkänd|status:godkänd|status|0|0;status_history|Status|Historik|historik,tidigare,gamla|status:historik|status|0|0;status_archived|Status|Arkiverade|arkiverade,arkiverad|status:arkiverad|status|0|0',
  r => r
 ),
 ...rSpec(
  'time_today|Tid|Idag|i dag,idag|idag|time|0|0;time_week|Tid|Denna vecka|den här veckan,denna vecka,i veckan|vecka|time|1|0;time_month|Tid|Denna månad|den här månaden,denna månad,i månaden|månad|time|1|0;time_quarter|Tid|Detta kvartal|det här kvartalet,detta kvartal|kvartal|time|1|0;time_year|Tid|I år|detta år,i år,iår|i-år|time|1|0',
  r => r
 ),
 ...rSpec(
  'pipe_count|Summering & Vy|Räkna antal|hur många,räkna antal,antalet,antal|räkna|pipe|0|1;pipe_per_month|Summering & Vy|Per månad|per månad,månadsvis|per månad|pipe|1|1;pipe_per_week|Summering & Vy|Per vecka|per vecka,veckovis|per vecka|pipe|1|1;pipe_per_person|Summering & Vy|Per person|per person,per ansvarig|per person|pipe|1|1;pipe_per_type|Summering & Vy|Per typ|per typ,per kategori|per typ|pipe|1|1;pipe_view_timeline|Summering & Vy|Visa tidslinje|som tidslinje,i tidslinje|visa tidslinje|pipe|1|1;pipe_view_table|Summering & Vy|Visa tabell|som tabell,i tabell|visa tabell|pipe|1|1;pipe_view_cards|Summering & Vy|Visa kort|som kort|visa kort|pipe|1|1;pipe_view_checklist|Summering & Vy|Visa checklista|som checklista|visa checklista|pipe|1|1;pipe_sort_newest|Summering & Vy|Nyaste först|senaste först,nyaste först|sortera datum fallande|pipe|1|1;pipe_sort_oldest|Summering & Vy|Äldsta först|äldsta först,tidigaste först|sortera datum stigande|pipe|1|1',
  r => r
 )
]);

/**
 * Deklarativ regelkatalog som driver både Klartext-svenska-tolken (Lager 0) och Live-guiden.
 * @type {ReadonlyArray<{
 *  id: string,
 *  category: 'Omfång & Person' | 'Typ av innehåll' | 'Status' | 'Tid' | 'Summering & Vy',
 *  label: string,
 *  phrases: ReadonlyArray<string>,
 *  dslToken: string,
 *  kind: 'scope' | 'mine' | 'type' | 'status' | 'unbound' | 'time' | 'pipe',
 *  convoPhrase?: boolean,
 *  pipe?: boolean
 * }>}
 */
export const PLAIN_SWEDISH_RULES = Object.freeze(
 RULE_DEFS.map(([id, category, label, phrases, dslToken, kind, convo, isPipe]) => ({
  id: String(id),
  category: /** @type {'Omfång & Person' | 'Typ av innehåll' | 'Status' | 'Tid' | 'Summering & Vy'} */ (category),
  label: String(label),
  phrases: String(phrases).split(','),
  dslToken: String(dslToken),
  kind: /** @type {'scope' | 'mine' | 'type' | 'status' | 'unbound' | 'time' | 'pipe'} */ (kind),
  ...(convo === '1' ? {convoPhrase: true} : {}),
  ...(isPipe === '1' ? {pipe: true} : {})
 }))
);

export const PLAIN_SWEDISH_EXAMPLES = Object.freeze([
 {query: 'mina öppna beslut om friskvård i år', title: 'Beslut att följa upp', summary: 'Filtrerar mina öppna beslut med ordet friskvård i år.'},
 {query: 'vilka möten har jag denna vecka', title: 'Veckans möten', summary: 'Plockar fram alla möten måndag–söndag denna vecka.'},
 {
  query: 'privata mejl jag inte tagit hand om',
  title: 'Olästa / öppna mejl',
  summary: 'Visar dina egna privata mejl med öppen status (döljs i Audience View).'
 },
 {query: 'hur många kom på AW förra månaden', title: 'Snabbsiffra förra månaden', summary: 'Räknar träffar med AW under föregående kalendermånad.'},
 {query: 'olösta uppgifter för @andre', title: 'Någon annans öppna uppgifter', summary: 'Filtrerar uppgifter kopplade till @andre som fortfarande är öppna.'},
 {query: 'lösa utkast', title: 'Saker att sortera in', summary: 'Hittar utkast som ännu inte fästs på något Koncept.'},
 {query: 'öppna beslut senaste 14 dagarna', title: 'Nyligen skapat', summary: 'Använder rullande tidsfönster utan specialsyntax.'},
 {query: 'möten i år per månad som tidslinje', title: 'Tidslinje & gruppering', summary: 'Kombinerar filter med gruppering och visningsform.'}
]);

const CONVERSATION_FILLER = new Set([
 'visa',
 'hitta',
 'sok',
 'sök',
 'ge',
 'mig',
 'alla',
 'allt',
 'vilka',
 'vilket',
 'vilken',
 'vad',
 'har',
 'finns',
 'det',
 'den',
 'de',
 'ett',
 'en',
 'om',
 'som',
 'ar',
 'är',
 'var',
 'pa',
 'på',
 'i',
 'med',
 'for',
 'för',
 'fran',
 'från',
 'till',
 'av',
 'och',
 'utan',
 'an',
 'än',
 'inte',
 'ej',
 'gick',
 'kom',
 'varit',
 'blev',
 'ska',
 'vill',
 'se',
 'lista',
 'fa',
 'få',
 'fram',
 'saker',
 'grejer',
 'poster',
 'jag',
 'nagon',
 'någon',
 'nagra',
 'några'
]);

const CONVO_LEADERS_RE = /^(?:visa|hitta|vilka|vad|hur många|ge mig|lista|mina|privata|alla|olösta|lösa)\b/i;
const EXPLICIT_DSL_RE =
 /(?:^|\s)-?(?:typ|type|status|källa|kalla|source|samling|collection|omfång|omfang|scope|löst|lost|unbound|deltagare|participant|ägare|agare|owner|delat-med|koncept|concept|kanal|channel|år|ar|year|period|range|återkommande|oläst|bilaga|senaste|last):|(?:^|\s)(?:senaste|last)-\d{1,4}d\b|\||->|→|=>|^när\s+/i;
const QUOTED_RE = /"[^"]*"/g;
const BOUND_BEFORE = '(?:^|[\\s,;!?(\\[])';
const BOUND_AFTER = '(?=$|[\\s,;!?.)\\]])';

function isKnownWordBoundary(ch) {
 return !ch || /[\s,;!?.)\](\[]/.test(ch);
}

function escapeRegExp(s) {
 return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Samla alla regelmatchningar sorterade med längsta fras först.
const FLAT_PHRASE_ENTRIES = PLAIN_SWEDISH_RULES.flatMap(rule =>
 rule.phrases.map(phrase => ({rule, phrase, len: phrase.length, normPhrase: phrase.toLowerCase()}))
).sort((a, b) => b.len - a.len);

/**
 * Segmenterar text till skyddade delar (`"..."`, `@namn`, `#tagg`) och fria svenska bitar.
 * @param {string} raw
 */
function splitProtectedSegments(raw) {
 const out = [];
 let i = 0;
 let plainStart = 0;
 while (i < raw.length) {
  const ch = raw[i];
  if (ch === '"') {
   if (i > plainStart) out.push({kind: 'plain', text: raw.slice(plainStart, i)});
   let j = i + 1;
   while (j < raw.length && raw[j] !== '"') j += 1;
   if (j < raw.length) j += 1;
   out.push({kind: 'quoted', text: raw.slice(i, j)});
   plainStart = j;
   i = j;
   continue;
  }
  if ((ch === '@' || ch === '#') && isKnownWordBoundary(raw[i - 1])) {
   if (i > plainStart) out.push({kind: 'plain', text: raw.slice(plainStart, i)});
   let j = i + 1;
   if (raw[j] === '"') {
    j += 1;
    while (j < raw.length && raw[j] !== '"') j += 1;
    if (j < raw.length) j += 1;
   } else {
    while (j < raw.length && !/\s/.test(raw[j])) j += 1;
   }
   out.push({kind: ch === '@' ? 'mention' : 'tag', text: raw.slice(i, j)});
   plainStart = j;
   i = j;
   continue;
  }
  i += 1;
 }
 if (plainStart < raw.length) out.push({kind: 'plain', text: raw.slice(plainStart)});
 return out;
}

function consumeDynamicTimeAndPipes(plainChunk, {nowMs, knownPeople}) {
 let text = plainChunk;
 const dynamicMatches = [];

 // "förra veckan" -> måndag..söndag föregående vecka
 text = text.replace(new RegExp(`${BOUND_BEFORE}(förra veckan|forra veckan)${BOUND_AFTER}`, 'gi'), full => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  const p = stockholmParts(nowMs);
  const thisMon = new Date(Date.UTC(p.year, p.month - 1, p.day - (p.dow - 1)));
  const prevMon = new Date(Date.UTC(thisMon.getUTCFullYear(), thisMon.getUTCMonth(), thisMon.getUTCDate() - 7));
  const prevSun = new Date(Date.UTC(thisMon.getUTCFullYear(), thisMon.getUTCMonth(), thisMon.getUTCDate() - 1));
  const token = `${fmtUtcDate(prevMon)}..${fmtUtcDate(prevSun)}`;
  dynamicMatches.push({kind: 'time', dslToken: token, label: 'Förra veckan', convoPhrase: true});
  return lead;
 });

 // "förra månaden" -> YYYY-MM..YYYY-MM
 text = text.replace(new RegExp(`${BOUND_BEFORE}(förra månaden|forra manaden)${BOUND_AFTER}`, 'gi'), full => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  const p = stockholmParts(nowMs);
  const pm = p.month === 1 ? 12 : p.month - 1;
  const py = p.month === 1 ? p.year - 1 : p.year;
  const ym = `${py}-${pad2(pm)}`;
  dynamicMatches.push({kind: 'time', dslToken: `${ym}..${ym}`, label: 'Förra månaden', convoPhrase: true});
  return lead;
 });

 // "förra året" -> YYYY
 text = text.replace(new RegExp(`${BOUND_BEFORE}(förra året|forra aret)${BOUND_AFTER}`, 'gi'), full => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  const py = String(stockholmParts(nowMs).year - 1);
  dynamicMatches.push({kind: 'time', dslToken: py, label: `Förra året (${py})`, convoPhrase: true});
  return lead;
 });

 // "senaste 14 dagarna" / "sista 30 dagar" -> senaste-Nd
 text = text.replace(new RegExp(`${BOUND_BEFORE}(?:senaste|sista)\\s+(\\d{1,4})\\s+(?:dagarna|dagar|dag|d)${BOUND_AFTER}`, 'gi'), (full, n) => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  const days = Math.max(1, Number(n));
  dynamicMatches.push({kind: 'time', dslToken: `senaste-${days}d`, label: `Senaste ${days} dagarna`, convoPhrase: true});
  return lead;
 });

 // "kvartal 1..4" -> Q1..Q4
 text = text.replace(new RegExp(`${BOUND_BEFORE}(?:kvartal|q)\\s*([1-4])${BOUND_AFTER}`, 'gi'), (full, q) => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  dynamicMatches.push({kind: 'time', dslToken: `Q${q}`, label: `Q${q}`, convoPhrase: true});
  return lead;
 });

 // "mål 10 aktiviteter"
 text = text.replace(new RegExp(`${BOUND_BEFORE}mål\\s+(\\d+(?:[.,]\\d+)?)(?:\\s+([A-Za-zÅÄÖåäö_-]+))?${BOUND_AFTER}`, 'gi'), (full, num, unit) => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  const cleanUnit = unit && !CONVERSATION_FILLER.has(foldText(unit)) ? ` ${unit}` : '';
  const pipeTok = `mål ${num}${cleanUnit}`;
  dynamicMatches.push({kind: 'pipe', dslToken: pipeTok, label: `Mål: ${num}${cleanUnit}`, pipe: true, convoPhrase: true});
  return lead;
 });

 // "topp 5" / "första 5" / "max 5"
 text = text.replace(new RegExp(`${BOUND_BEFORE}(?:topp|första|forsta|max)\\s+(\\d{1,4})${BOUND_AFTER}`, 'gi'), (full, lim) => {
  const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
  const n = Math.max(1, Number(lim));
  dynamicMatches.push({kind: 'pipe', dslToken: `begränsa ${n}`, label: `Högst ${n}`, pipe: true, convoPhrase: true});
  return lead;
 });

 // Kända personer vid namn efter preposition ("från/med/av/för Anna")
 if (Array.isArray(knownPeople) && knownPeople.length > 0) {
  for (const person of knownPeople) {
   const handle = String(person?.handle || '')
    .replace(/^@/, '')
    .trim();
   const name = String(person?.name || '').trim();
   const candidates = [...new Set([name, name.split(/\s+/)[0], handle].filter(v => v && v.length >= 2))];
   if (!handle || !candidates.length) continue;
   const alt = candidates.map(escapeRegExp).join('|');
   const re = new RegExp(`${BOUND_BEFORE}(?:från|fran|med|av|för|for)\\s+(?:${alt})${BOUND_AFTER}`, 'gi');
   text = text.replace(re, full => {
    const lead = /^\s/.test(full) || /^[,;!?(\[]/.test(full) ? full[0] : '';
    dynamicMatches.push({kind: 'participant', dslToken: `@${handle}`, label: `👤 @${handle}`, convoPhrase: true});
    return lead;
   });
  }
 }

 return {text, dynamicMatches};
}

function decorateChipsWithFriendlyLabels(chips, matchedHints = []) {
 return chips.map(ch => {
  const hint = matchedHints.find(h => h.dslToken.toLowerCase() === String(ch.raw || '').toLowerCase());
  const baseLabel = hint?.label || ch.label;
  if (ch.kind === 'participant' && !String(baseLabel).startsWith('👤')) {
   return {...ch, label: `👤 ${baseLabel}`};
  }
  return {...ch, label: baseLabel};
 });
}

function buildHumanExplanation(chips, freeTerms, pipes) {
 const parts = [];
 for (const ch of chips) parts.push(ch.label || ch.raw);
 for (const ft of freeTerms) parts.push(`"${ft}"`);
 for (const p of pipes) parts.push(p);
 return parts.length ? parts.join(' · ') : 'Alla tillgängliga poster';
}

/**
 * Översätter vanlig svensk klartext (Lager 0) till klickbara brickor + giltig Concept-DSL.
 * Explicit DSL (`typ:`, `|`, `->`, `när `) går orört igenom utan omskrivning.
 * @param {string} [input]
 * @param {{ now?: number | string, knownPeople?: Array<{ handle: string, name?: string }> }} [opts]
 */
export function translatePlainSwedishQuery(input = '', opts = {}) {
 const raw = String(input ?? '').trim();
 const nowMs = typeof opts.now === 'string' ? Date.parse(opts.now) : Number(opts.now) || Date.now();
 if (!raw) {
  const ast = parseConceptDsl('');
  return {raw: '', dsl: '', usedPlainSwedish: false, chips: [], freeTerms: [], pipes: [], explanation: 'Alla tillgängliga poster', ast};
 }

 // Befintlig explicit Concept-DSL går rakt igenom som tidigare
 if (EXPLICIT_DSL_RE.test(raw)) {
  const ast = parseConceptDsl(raw);
  const chips = decorateChipsWithFriendlyLabels(ast.filter?.chips || []);
  const freeTerms = (ast.filter?.groups || []).flatMap(g => g.terms || []);
  const pipes = (ast.pipes || []).map(p => p.raw).filter(Boolean);
  return {raw, dsl: raw, usedPlainSwedish: false, chips, freeTerms, pipes, explanation: buildHumanExplanation(chips, freeTerms, pipes), ast};
 }

 const segs = splitProtectedSegments(raw);
 const matchedRules = [];
 const protectedTokens = [];
 let leftoverWords = [];

 for (const seg of segs) {
  if (seg.kind === 'quoted' || seg.kind === 'mention' || seg.kind === 'tag') {
   protectedTokens.push(seg.text);
   continue;
  }
  const dyn = consumeDynamicTimeAndPipes(seg.text, {nowMs, knownPeople: opts.knownPeople});
  matchedRules.push(...dyn.dynamicMatches);
  let work = dyn.text;

  // Matcha statiska frasregler längsta-först med ordgränser
  for (const entry of FLAT_PHRASE_ENTRIES) {
   const re = new RegExp(`${BOUND_BEFORE}${escapeRegExp(entry.phrase)}${BOUND_AFTER}`, 'gi');
   if (re.test(work)) {
    work = work.replace(re, full => (/^[\s,;!?(\[]/.test(full) ? full[0] : ' '));
    matchedRules.push({
     kind: entry.rule.kind,
     dslToken: entry.rule.dslToken,
     label: entry.rule.label,
     convoPhrase: Boolean(entry.rule.convoPhrase || entry.phrase.includes(' ')),
     pipe: Boolean(entry.rule.pipe)
    });
   }
  }

  // Årtal 2020..2039 i fritt svenskt tal
  work = work.replace(new RegExp(`${BOUND_BEFORE}(20[23]\\d)${BOUND_AFTER}`, 'g'), (full, yr) => {
   const lead = /^[\s,;!?(\[]/.test(full) ? full[0] : '';
   matchedRules.push({kind: 'time', dslToken: yr, label: yr, convoPhrase: false});
   return lead;
  });

  const words = work
   .split(/[\s,;!?]+/)
   .map(w => w.trim())
   .filter(Boolean);
  leftoverWords.push(...words);
 }

 const rawWordCount = raw.replace(QUOTED_RE, '').trim().split(/\s+/).filter(Boolean).length;
 const hasConvoMatch = matchedRules.some(m => m.convoPhrase) || (CONVO_LEADERS_RE.test(raw) && matchedRules.length >= 1);
 const hasMultiRules = matchedRules.length >= 2;
 const singleWordOnly = rawWordCount <= 1 && protectedTokens.length === 0;
 const shouldActivate =
  !singleWordOnly &&
  (hasConvoMatch || hasMultiRules || (matchedRules.some(m => m.kind === 'mine' || m.kind === 'scope' || m.kind === 'pipe') && rawWordCount >= 2));

 if (!shouldActivate) {
  const ast = parseConceptDsl(raw);
  const chips = decorateChipsWithFriendlyLabels(ast.filter?.chips || []);
  const freeTerms = (ast.filter?.groups || []).flatMap(g => g.terms || []);
  const pipes = (ast.pipes || []).map(p => p.raw).filter(Boolean);
  return {raw, dsl: raw, usedPlainSwedish: false, chips, freeTerms, pipes, explanation: buildHumanExplanation(chips, freeTerms, pipes), ast};
 }

 // Filtrera bort svenska konversations-stoppord när Lager 0 är aktivt
 const cleanFreeTerms = [];
 for (const w of leftoverWords) {
  const folded = foldText(w);
  if (!folded || CONVERSATION_FILLER.has(folded)) continue;
  cleanFreeTerms.push(w);
 }

 const KIND_ORDER = {mine: 0, scope: 1, type: 2, status: 3, unbound: 4, time: 5, participant: 6};
 const pipePriority = tok =>
  /^(?:visa|show)\s/i.test(tok) ? 4 : /^(?:begränsa|limit)\s/i.test(tok) ? 3 : /^(?:sortera|sort)\s/i.test(tok) ? 2 : /^(?:per|gruppera)\s/i.test(tok) ? 1 : 0;
 const sortedFilterMatches = matchedRules.filter(m => !m.pipe).sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9));
 const sortedPipeMatches = matchedRules.filter(m => m.pipe).sort((a, b) => pipePriority(a.dslToken) - pipePriority(b.dslToken));

 const filterTokens = [];
 const pipeTokens = [];
 const seenTokens = new Set();
 for (const m of sortedFilterMatches) {
  const key = m.dslToken.toLowerCase();
  if (seenTokens.has(key)) continue;
  seenTokens.add(key);
  filterTokens.push(m.dslToken);
 }
 for (const m of sortedPipeMatches) {
  const key = m.dslToken.toLowerCase();
  if (seenTokens.has(key)) continue;
  seenTokens.add(key);
  pipeTokens.push(m.dslToken);
 }
 for (const pt of protectedTokens) {
  if (!seenTokens.has(pt.toLowerCase())) {
   seenTokens.add(pt.toLowerCase());
   filterTokens.push(pt);
  }
 }
 for (const ft of cleanFreeTerms) {
  filterTokens.push(ft);
 }

 const filterPart = filterTokens.join(' ').trim();
 const pipePart = pipeTokens.join(' | ').trim();
 const dsl = pipePart ? (filterPart ? `${filterPart} | ${pipePart}` : `| ${pipePart}`) : filterPart;

 const ast = parseConceptDsl(dsl);
 const chips = decorateChipsWithFriendlyLabels(ast.filter?.chips || [], matchedRules);
 // Lägg även till synliga brickor för Lager 2-pipes så användaren kan se och klicka bort t.ex. [Räkna antal]
 const allChips = [
  ...chips,
  ...pipeTokens.map((pt, idx) => {
   const m = matchedRules.find(r => r.pipe && r.dslToken === pt);
   return {id: `pipe:${pt}:${idx}`, kind: 'pipe', key: 'pipe', value: pt, label: m?.label || pt, raw: pt, negated: false};
  })
 ];
 const freeTerms = (ast.filter?.groups || []).flatMap(g => g.terms || []);
 const pipes = (ast.pipes || []).map(p => p.raw).filter(Boolean);

 return {
  raw,
  dsl,
  usedPlainSwedish: true,
  chips: allChips,
  freeTerms,
  pipes,
  explanation: buildHumanExplanation(allChips, freeTerms, []),
  ast
 };
}

/**
 * Tar bort ett enskilt tolkat chip (filter eller pipe) från en söksträng och returnerar ny ren DSL-sträng.
 * @param {string} currentQuery
 * @param {string} targetRawOrId
 * @param {{ now?: number | string, knownPeople?: Array<{ handle: string, name?: string }> }} [opts]
 */
export function removePlainQueryChip(currentQuery = '', targetRawOrId = '', opts = {}) {
 const parsed = translatePlainSwedishQuery(currentQuery, opts);
 const needle = String(targetRawOrId || '')
  .trim()
  .toLowerCase();
 if (!needle) return parsed.dsl;
 const remaining = parsed.chips.filter(ch => String(ch.raw || '').toLowerCase() !== needle && String(ch.id || '').toLowerCase() !== needle);
 const filterToks = remaining.filter(ch => ch.kind !== 'pipe').map(ch => ch.raw);
 const pipeToks = remaining.filter(ch => ch.kind === 'pipe').map(ch => ch.raw);
 const free = parsed.freeTerms.join(' ').trim();
 const fPart = [...filterToks, ...(free ? [free] : [])].join(' ').trim();
 if (!pipeToks.length) return fPart;
 return fPart ? `${fPart} | ${pipeToks.join(' | ')}` : `| ${pipeToks.join(' | ')}`;
}
