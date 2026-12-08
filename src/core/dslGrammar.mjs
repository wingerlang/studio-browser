// Enhetlig 3-lagers Concept-DSL-grammatik & ReDoS-säker tecken-för-tecken-skanner (T-1792).
// Lager 1: Korthand ↔ Klickbara chips | Lager 2: `|`-pipe | Lager 3: `när … → …` (delad AST med facilitateRules.mjs).
// Ren webbläsarkompatibel ESM utan Node-beroenden (< 500 rader).

export const DSL_LAYER_KINDS = Object.freeze(['filter', 'pipe', 'rule']);

const toAliasMap = spec =>
 Object.freeze(Object.fromEntries(spec.split('|').flatMap(r => (([v, ks]) => (ks ? ks.split(',') : [v]).map(k => [k, v]))(r.split(':')))));

const SCOPE_ALIASES = toAliasMap('private:privat,private|office:kontoret,office,org|shared:delat,shared|all:alla,all');
const SCOPE_LABELS = Object.freeze({private: '@privat', office: '@kontoret', shared: '@delat', all: 'omfång:alla'});
const TYPE_ALIASES = toAliasMap(
 'koncept:koncept,concept,concept_instance,concept_series|beslut:beslut,decision|krav:krav,requirement,action,uppgift,todo|checklista:checklista,checklist|händelse:händelse,handelse,event,möte,mote,meeting|mejl:mejl,mail,email,epost|bilaga:bilaga,attachment,file,fil,photo,foto|whiteboard:board,whiteboard|mindmap:mind,mindmap|studio:studio,space|facet|ark|notes|deck|pulse|source|person'
);
const SOURCE_ALIASES = toAliasMap(
 'mejl:mejl,mail,email,graph_mail,eml|kalender:kalender,calendar,outlook,outlook_calendar,ics|webhook:webhook,power_automate,powerautomate|qr|manuell:manuell,manual|entra|source|core|legacy'
);
const STATUS_ALIASES = toAliasMap(
 'gällande:gällande,gallande,active|utkast:utkast,draft|historik:historik,superseded|arkiverad:arkiverad,archived|klar:klar,done,completed|öppen:öppen,oppen,open|blockerad:blockerad,blocked|inbox:inkorg,inbox|approved:godkänd,godkand,approved|hidden:dold,hidden'
);
const VIEW_ALIASES = toAliasMap(
 'tidslinje:tidslinje,timeline|kort:kort,cards|tabell:tabell,table|checklista:checklista,checklist|karta:karta,map|mål:mål,mal,goal|diagram:diagram,chart'
);
const AGG_ALIASES = toAliasMap('sum:summa,sum|avg:snitt,avg,medel|p50:p50,median|min|max');
const SORT_FIELD_ALIASES = toAliasMap(
 'datum:datum,date,occurredat|vikt:vikt,weight|deadline:deadline,dueat|antal:antal,count|titel:titel,title|ändrad:ändrad,andrad,updated,updatedat'
);
const TIME_FIXED = toAliasMap(
 'today:idag,today|week:vecka,denna-vecka,week,this-week|month:månad,manad,denna-månad,month,this-month|quarter:kvartal,detta-kvartal,quarter,this-quarter|current_year:i-år,iar,iår,this-year'
);
const TIME_LABELS = Object.freeze({today: 'Idag', week: 'Denna vecka', month: 'Denna månad', quarter: 'Detta kvartal', current_year: 'I år'});

const BOOL_TRUE = new Set(['ja', 'yes', 'true', '1', 'på', 'pa']);
const BOOL_FALSE = new Set(['nej', 'no', 'false', '0', 'av']);
const isWs = ch => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';

function advanceDepth(src, i, state) {
 const ch = src[i];
 const next = src[i + 1];
 if (state.quote) {
  if (ch === '\\' && next !== undefined) return 2;
  if (ch === state.quote) state.quote = '';
  return 1;
 }
 if (ch === '"' || ch === "'") return (state.quote = ch), 1;
 if (ch === '{' && next === '{') return (state.brace += 1), 2;
 if (ch === '}' && next === '}' && state.brace > 0) return (state.brace -= 1), 2;
 if (ch === '[' && next === '[') return (state.bracket += 1), 2;
 if (ch === ']' && next === ']' && state.bracket > 0) return (state.bracket -= 1), 2;
 if (ch === '(') state.paren += 1;
 else if (ch === ')' && state.paren > 0) state.paren -= 1;
 return 1;
}

const atTopLevel = s => s.quote === '' && s.brace === 0 && s.bracket === 0 && s.paren === 0;

/** Skannar balanserade inline-tokens (`{{...}}`, `[[...]]` och omgivande text) tecken för tecken. */
export function scanBalancedTokens(input) {
 const src = String(input ?? '');
 const out = [];
 let i = 0;
 let textStart = 0;
 while (i < src.length) {
  const openTwo = src.slice(i, i + 2);
  if (openTwo !== '{{' && openTwo !== '[[') {
   i += 1;
   continue;
  }
  if (i > textStart) out.push({kind: 'text', raw: src.slice(textStart, i), inner: src.slice(textStart, i), start: textStart, end: i});
  const key = openTwo === '{{' ? 'brace' : 'bracket';
  const closeTwo = openTwo === '{{' ? '}}' : ']]';
  const start = i;
  const st = {quote: '', brace: 0, bracket: 0, paren: 0};
  i += advanceDepth(src, i, st);
  while (i < src.length && st[key] > 0) i += advanceDepth(src, i, st);
  const raw = src.slice(start, i);
  const closed = st[key] === 0 && raw.endsWith(closeTwo);
  out.push({kind: key === 'brace' ? 'widget' : 'bracket', raw, inner: closed ? raw.slice(2, -2) : raw.slice(2), closed, start, end: i});
  textStart = i;
 }
 if (textStart < src.length) out.push({kind: 'text', raw: src.slice(textStart), inner: src.slice(textStart), start: textStart, end: src.length});
 return out;
}

/** Delar sträng på toppnivå-separator (respekterar citattecken, `{{...}}`, `[[...]]` och `(...)`). */
export function splitTopLevel(input, separator) {
 const src = String(input ?? '');
 const parts = [];
 const state = {quote: '', brace: 0, bracket: 0, paren: 0};
 let start = 0;
 let i = 0;
 while (i < src.length) {
  if (atTopLevel(state) && src[i] === separator) {
   parts.push(src.slice(start, i));
   i += 1;
   start = i;
   continue;
  }
  i += advanceDepth(src, i, state);
 }
 parts.push(src.slice(start));
 return parts;
}

export const splitDslPipes = input =>
 splitTopLevel(input, '|')
  .map(s => s.trim())
  .filter(Boolean);
export const splitWidgetParams = innerText =>
 splitTopLevel(innerText, ';')
  .map(s => s.trim())
  .filter(Boolean);

/** Tokeniserar ett DSL-filtersegment tecken för tecken med citatstöd (`#"Fler ord"`, `samling:"Tech Lunch"`, `"exakt fras"`). */
export function tokenizeDslSegment(segment) {
 const src = String(segment ?? '').trim();
 const tokens = [];
 let i = 0;
 while (i < src.length) {
  while (i < src.length && isWs(src[i])) i += 1;
  if (i >= src.length) break;
  const start = i;
  let text = '';
  let quoted = false;
  const state = {quote: '', brace: 0, bracket: 0, paren: 0};
  while (i < src.length) {
   const ch = src[i];
   if (state.quote) {
    if (ch === '\\' && i + 1 < src.length) {
     text += src[i + 1];
     i += 2;
    } else {
     if (ch === state.quote) state.quote = '';
     else text += ch;
     i += 1;
    }
    continue;
   }
   if (state.brace === 0 && state.bracket === 0) {
    if (ch === '"' || ch === "'") {
     state.quote = ch;
     quoted = true;
     i += 1;
     continue;
    }
    if (isWs(ch)) break;
   }
   const step = advanceDepth(src, i, state);
   text += src.slice(i, i + step);
   i += step;
  }
  const raw = src.slice(start, i);
  if (text || raw) tokens.push({raw, text, quoted});
 }
 return tokens;
}

function parseBool(val) {
 const low = String(val ?? '')
  .trim()
  .toLowerCase();
 return BOOL_TRUE.has(low) ? true : BOOL_FALSE.has(low) ? false : null;
}

/** Tolkar tidsuttryck (`2026`, `i-år`, `idag`, `vecka`, `månad`, `kvartal`, `Q1`–`Q4`, `senaste-30d`, `YYYY-MM..YYYY-MM`). */
export function parseTimeToken(rawVal) {
 const s = String(rawVal ?? '').trim();
 if (!s) return null;
 const low = s.toLowerCase();
 if (TIME_FIXED[low]) return {kind: TIME_FIXED[low], raw: s, label: TIME_LABELS[TIME_FIXED[low]]};
 if (/^q[1-4]$/.test(low)) return {kind: 'quarter_num', quarter: Number(low[1]), raw: s.toUpperCase(), label: s.toUpperCase()};
 if (/^\d{4}$/.test(low)) {
  const year = Number(low);
  if (year >= 1900 && year <= 2100) return {kind: 'year', year, raw: s, label: s};
 }
 const lastMatch = low.match(/^(?:senaste|last)-(\d{1,4})d$/);
 if (lastMatch) return {kind: 'last_days', days: Math.max(1, Number(lastMatch[1])), raw: s, label: `Senaste ${Math.max(1, Number(lastMatch[1]))}d`};
 const dots = s.indexOf('..');
 if (dots > 0 && dots < s.length - 2) {
  const from = s.slice(0, dots).trim();
  const to = s.slice(dots + 2).trim();
  if (/^\d{4}-\d{2}(?:-\d{2})?$/.test(from) && /^\d{4}-\d{2}(?:-\d{2})?$/.test(to)) return {kind: 'range', from, to, raw: s, label: `${from}..${to}`};
 }
 return null;
}

const LIST_KEYS =
 'tags notTags collections notCollections scopes notScopes participants notParticipants owners notOwners sharedWith types notTypes sources notSources statuses notStatuses conceptIds notConceptIds channels timeWindows notTimeWindows phrases notPhrases terms notTerms'.split(
  ' '
 );

function emptyGroup() {
 const g = {mineOnly: null, unbound: null, recurring: null, unread: null, hasAttachment: null};
 for (const k of LIST_KEYS) g[k] = [];
 return g;
}

const addChip = (chips, kind, key, value, label, raw, negated = false) =>
 chips.push({id: `${kind}:${negated ? '-' : ''}${value}:${chips.length}`, kind, key, value, label, raw, negated});

const fmtTok = (prefix, val, neg = false) => `${neg ? '-' : ''}${prefix}${/\s/.test(String(val)) ? `"${val}"` : val}`;

const LIST_ALIAS_TABLES = {scope: SCOPE_ALIASES, type: TYPE_ALIASES, source: SOURCE_ALIASES, status: STATUS_ALIASES};
const LIST_FIELD_SPECS = Object.freeze(
 Object.fromEntries(
  [
   'samling,collection|collections|notCollections|collection|samling|Samling||1|0|0|0',
   'tagg,tag|tags|notTags|tag|#|||1|0|1|0',
   'omfång,omfang,scope|scopes|notScopes|scope|omfång||scope|0|0|0|0',
   'deltagare,participant|participants|notParticipants|participant|deltagare|Deltagare||1|1|0|0',
   'ägare,agare,owner|owners|notOwners|owner|ägare|Ägare||1|1|0|0',
   'delat-med,shared-with|sharedWith|sharedWith|shared_with|delat-med|Delat med||1|1|0|0',
   'typ,type|types|notTypes|type|typ|Typ|type|0|0|0|1',
   'källa,kalla,source|sources|notSources|source|källa|Källa|source|0|0|0|1',
   'status|statuses|notStatuses|status|status|Status|status|0|0|0|1',
   'koncept,concept|conceptIds|notConceptIds|concept|koncept|Koncept||0|0|0|0',
   'kanal,channel|channels|channels|channel|kanal|Kanal||1|0|0|0'
  ].flatMap(line => {
   const [ks, pos, neg, chip, key, lbl, tbl, low, stripAt, isTag, passUnknown] = line.split('|');
   const spec = {
    pos,
    neg,
    chip,
    key,
    lbl,
    aliases: tbl ? LIST_ALIAS_TABLES[tbl] : null,
    low: low === '1',
    stripAt: stripAt === '1',
    prefix: isTag === '1' ? '#' : '',
    passUnknown: passUnknown === '1'
   };
   return ks.split(',').map(k => [k, spec]);
  })
 )
);

const BOOL_FIELD_SPECS = Object.freeze(
 Object.fromEntries(
  [
   'löst,lost,unbound|unbound|unbound|löst|Löst: ja|Löst: nej',
   'återkommande,aterkommande,recurring|recurring|recurring|återkommande|Återkommande|Engångs',
   'oläst,olast,unread|unread|unread|oläst|Olästa|Lästa',
   'bilaga,attachment|hasAttachment|attachment|bilaga|Med bilaga|Utan bilaga'
  ].flatMap(line => {
   const [ks, prop, chip, key, yes, no] = line.split('|');
   return ks.split(',').map(k => [k, {prop, chip, key, yes, no}]);
  })
 )
);

function resolveSpecValue(lSpec, val) {
 const clean = lSpec.stripAt ? val.replace(/^@/, '') : val;
 if (lSpec.aliases) return {clean, mapped: lSpec.aliases[clean.toLowerCase()] || (lSpec.passUnknown ? clean.toLowerCase() : null)};
 return {clean, mapped: lSpec.low ? clean.toLowerCase() : clean};
}

function applyKeyValueToken(group, chips, key, rawVal, outerNeg, rawTok) {
 let matched = false;
 const parts = splitTopLevel(rawVal, ',')
  .map(v => v.trim())
  .filter(Boolean);
 for (const part of parts) {
  const innerNeg = part.startsWith('-') && part.length > 1;
  const neg = outerNeg !== innerNeg;
  const val = innerNeg ? part.slice(1) : part;
  const lSpec = LIST_FIELD_SPECS[key];
  if (lSpec) {
   const {clean, mapped} = resolveSpecValue(lSpec, val);
   if (mapped) {
    group[neg ? lSpec.neg : lSpec.pos].push(mapped);
    const disp = lSpec.stripAt ? `@${clean}` : clean;
    const label = lSpec.chip === 'scope' ? SCOPE_LABELS[mapped] || mapped : lSpec.prefix ? `${lSpec.prefix}${clean}` : `${lSpec.lbl}: ${disp}`;
    const raw = lSpec.prefix ? fmtTok(lSpec.prefix, clean, neg) : fmtTok(`${lSpec.key}:`, lSpec.aliases ? mapped : disp, neg);
    addChip(chips, lSpec.chip, lSpec.key, mapped, label, raw, neg);
    matched = true;
   }
   continue;
  }
  const bSpec = BOOL_FIELD_SPECS[key];
  if (bSpec) {
   const b = parseBool(val);
   if (b !== null) {
    const eff = neg ? !b : b;
    group[bSpec.prop] = eff;
    addChip(chips, bSpec.chip, bSpec.key, eff ? 'ja' : 'nej', eff ? bSpec.yes : bSpec.no, `${bSpec.key}:${eff ? 'ja' : 'nej'}`, false);
    matched = true;
   }
   continue;
  }
  if (key === 'år' || key === 'ar' || key === 'year' || key === 'period' || key === 'range') {
   const tw = parseTimeToken(val);
   if (tw) {
    group[neg ? 'notTimeWindows' : 'timeWindows'].push(tw);
    addChip(chips, 'time', key, tw.raw, tw.label, `${neg ? '-' : ''}${key}:${tw.raw}`, neg);
    matched = true;
   }
  }
 }
 if (!matched) group[outerNeg ? 'notTerms' : 'terms'].push(rawTok.toLowerCase());
}

function applyToken(group, chips, tok) {
 const txt = tok.text;
 if (!txt) return;
 const neg = !tok.quoted && txt.startsWith('-') && txt.length > 1;
 const body = neg ? txt.slice(1) : txt;
 const low = body.toLowerCase();
 if (tok.quoted && !txt.startsWith('#') && !txt.startsWith('@') && !txt.startsWith('-') && !txt.includes(':')) {
  group.phrases.push(low);
  return addChip(chips, 'phrase', 'fras', txt, `"${txt}"`, `"${txt}"`, false);
 }
 if (!tok.quoted && (low === 'and' || low === 'och')) return;
 if (body.startsWith('#') && body.length > 1) {
  const tagVal = body.slice(1);
  group[neg ? 'notTags' : 'tags'].push(tagVal.toLowerCase());
  return addChip(chips, 'tag', '#', tagVal, `#${tagVal}`, fmtTok('#', tagVal, neg), neg);
 }
 if (body.startsWith('@') && body.length > 1) {
  const target = body.slice(1);
  const lowTarget = target.toLowerCase();
  if (SCOPE_ALIASES[lowTarget]) {
   const sc = SCOPE_ALIASES[lowTarget];
   group[neg ? 'notScopes' : 'scopes'].push(sc);
   return addChip(chips, 'scope', '@', sc, SCOPE_LABELS[sc] || `@${lowTarget}`, `${neg ? '-' : ''}@${lowTarget}`, neg);
  }
  if (lowTarget === 'jag' || lowTarget === 'me') {
   group.mineOnly = !neg;
   return addChip(chips, 'mine', '@', 'jag', neg ? '-@jag' : '@jag', `${neg ? '-' : ''}@jag`, neg);
  }
  group[neg ? 'notParticipants' : 'participants'].push(lowTarget);
  return addChip(chips, 'participant', '@', target, `@${target}`, fmtTok('@', target, neg), neg);
 }
 const colonIdx = body.indexOf(':');
 if (colonIdx > 0 && colonIdx < body.length - 1)
  return applyKeyValueToken(group, chips, body.slice(0, colonIdx).toLowerCase(), body.slice(colonIdx + 1), neg, body);
 const tw = parseTimeToken(body);
 if (tw) {
  group[neg ? 'notTimeWindows' : 'timeWindows'].push(tw);
  return addChip(chips, 'time', 'tid', tw.raw, tw.label, `${neg ? '-' : ''}${tw.raw}`, neg);
 }
 if (neg && STATUS_ALIASES[low]) {
  group.notStatuses.push(STATUS_ALIASES[low]);
  return addChip(chips, 'status', 'status', STATUS_ALIASES[low], `-${STATUS_ALIASES[low]}`, `-${low}`, true);
 }
 if (tok.quoted || (neg && tok.raw.includes('"'))) {
  group[neg ? 'notPhrases' : 'phrases'].push(low);
  return addChip(chips, 'phrase', 'fras', body, `${neg ? '-' : ''}"${body}"`, `${neg ? '-' : ''}"${body}"`, neg);
 }
 group[neg ? 'notTerms' : 'terms'].push(low);
}

/** Parsar Lager 1 (filter & korthand) till OR-grupper och klickbara chips. */
export function parseDslFilter(filterText = '') {
 const rawGroups = [[]];
 for (const tok of tokenizeDslSegment(filterText)) {
  const low = tok.text.toLowerCase();
  if (!tok.quoted && (low === 'eller' || low === 'or')) {
   if (rawGroups[rawGroups.length - 1].length > 0) rawGroups.push([]);
   continue;
  }
  rawGroups[rawGroups.length - 1].push(tok);
 }
 const chips = [];
 const groups = [];
 for (const toks of rawGroups) {
  if (!toks.length) continue;
  const grp = emptyGroup();
  for (const t of toks) applyToken(grp, chips, t);
  groups.push(grp);
 }
 return {raw: String(filterText ?? '').trim(), groups, chips};
}

/** Parsar ett enskilt Lager 2-pipe-steg (`mål`, `räkna`, `summa`, `per`, `gruppera`, `sortera`, `begränsa`, `visa`). */
export function parseDslPipeStage(stageText) {
 const raw = String(stageText ?? '').trim();
 const low = raw.toLowerCase();
 const goalMatch = raw.match(/^(?:mål|mal|goal)\s+(\d+(?:[.,]\d+)?)(?:\s+(.+))?$/i);
 if (goalMatch) return {kind: 'goal', target: Number(goalMatch[1].replace(',', '.')), unit: (goalMatch[2] || '').trim(), raw};
 if (/^(?:räkna|rakna|count)$/i.test(low)) return {kind: 'count', mode: 'items', field: null, raw};
 const countFn = raw.match(/^(?:räkna|rakna|count)\s+(unika|unique|totala|total)\s*\(([^)]+)\)$/i);
 if (countFn) return {kind: 'count', mode: countFn[1].toLowerCase().startsWith('u') ? 'unique' : 'total', field: countFn[2].trim().toLowerCase(), raw};
 const aggMatch = raw.match(/^(summa|sum|snitt|avg|medel|p50|median|min|max)\s*\(([^)]+)\)$/i);
 if (aggMatch) return {kind: 'aggregate', op: AGG_ALIASES[aggMatch[1].toLowerCase()] || 'sum', field: aggMatch[2].trim().toLowerCase(), raw};
 const perMatch = raw.match(/^per\s+([a-zåäö0-9_-]+)$/i);
 if (perMatch) return {kind: 'per', dimension: perMatch[1].toLowerCase(), raw};
 const groupMatch = raw.match(/^(?:gruppera|group)\s+([a-zåäö0-9_-]+)$/i);
 if (groupMatch) return {kind: 'group', by: groupMatch[1].toLowerCase(), raw};
 const sortMatch = raw.match(/^(?:sortera|sort)\s+([a-zåäö0-9_-]+)(?:\s+(stigande|fallande|asc|desc))?$/i);
 if (sortMatch) {
  const f = SORT_FIELD_ALIASES[sortMatch[1].toLowerCase()] || sortMatch[1].toLowerCase();
  const dirRaw = (sortMatch[2] || '').toLowerCase();
  const defDir = ['datum', 'vikt', 'antal', 'ändrad'].includes(f) ? 'desc' : 'asc';
  const direction = dirRaw === 'stigande' || dirRaw === 'asc' ? 'asc' : dirRaw === 'fallande' || dirRaw === 'desc' ? 'desc' : defDir;
  return {kind: 'sort', field: f, direction, raw};
 }
 const limitMatch = raw.match(/^(?:begränsa|begransa|limit)\s+(\d+)$/i);
 if (limitMatch) return {kind: 'limit', limit: Math.max(1, Number(limitMatch[1])), raw};
 const viewMatch = raw.match(/^(?:visa|show)\s+([a-zåäö0-9_-]+)$/i);
 if (viewMatch) return {kind: 'view', view: VIEW_ALIASES[viewMatch[1].toLowerCase()] || viewMatch[1].toLowerCase(), raw};
 return {kind: 'unknown', raw};
}

function findTopLevelToken(src, needles) {
 const state = {quote: '', brace: 0, bracket: 0, paren: 0};
 for (let i = 0; i < src.length; i += 1) {
  if (atTopLevel(state)) {
   for (const n of needles) {
    if (src.slice(i, i + n.length) === n) return {token: n, index: i, len: n.length};
   }
  }
  i += advanceDepth(src, i, state) - 1;
 }
 return null;
}

/**
 * Delad Lager 3-villkorsparser för både `core/facilitateRules.mjs` och Concept-DSL-regler.
 * @param {string} rawText
 * @returns {import('../types/core.d.mts').FacilitateCondition & { filter?: ReturnType<typeof parseDslFilter>, widget?: string }}
 */
export function parseDslCondition(rawText) {
 const clean = String(rawText ?? '')
  .trim()
  .replace(/^(?:när|nar|when)\s+/i, '')
  .trim();
 if (!clean) return {kind: 'manual'};
 if (/^(?:timer|tid|klocka)\s*(?:=|==|<=)?\s*0\s*s?$/i.test(clean) || /^timer_zero$/i.test(clean)) return {kind: 'timer_zero', op: '=', value: 0};
 const cmp = findTopLevelToken(clean, ['==', '!=', '<=', '>=', '=', '<', '>']);
 if (cmp) {
  const lhs = clean.slice(0, cmp.index).trim();
  const rhsRaw = clean.slice(cmp.index + cmp.len).trim();
  const rhsUnquoted = (rhsRaw.startsWith('"') && rhsRaw.endsWith('"')) || (rhsRaw.startsWith("'") && rhsRaw.endsWith("'")) ? rhsRaw.slice(1, -1) : rhsRaw;
  const isPercent = rhsUnquoted.endsWith('%');
  const numCandidate = Number(rhsUnquoted.replace(/%$/, '').replace(',', '.').trim());
  const value = rhsUnquoted !== '' && Number.isFinite(numCandidate) ? numCandidate : rhsUnquoted;
  const lhsTokens = tokenizeDslSegment(lhs);
  const metric = lhsTokens.length > 0 ? lhsTokens[lhsTokens.length - 1].raw : lhs;
  const filterTokens = lhsTokens
   .slice(0, -1)
   .map(t => t.raw)
   .join(' ');
  const lowMetric = metric.toLowerCase();
  const op = /** @type {import('../types/core.d.mts').FacilitateCondition['op']} */ (cmp.token);
  if (lowMetric === 'timer' && Number(value) === 0 && (op === '=' || op === '==' || op === '<=')) return {kind: 'timer_zero', op, value: 0};
  const kind = lowMetric === 'svarsfrekvens' || lowMetric === 'responserate' || lowMetric === 'response_rate' ? 'response_rate' : 'threshold';
  /** @type {import('../types/core.d.mts').FacilitateCondition & { filter?: ReturnType<typeof parseDslFilter>, widget?: string }} */
  const res = {kind, metric, op, value};
  if (/^[A-Z]{1,3}[1-9]\d{0,3}$/.test(metric)) res.cellKey = metric;
  if (metric.startsWith('{{') && metric.endsWith('}}')) res.widget = metric;
  const filter = filterTokens ? parseDslFilter(filterTokens) : undefined;
  if (filter?.groups.length) res.filter = filter;
  if (isPercent) res.isPercent = true;
  return res;
 }
 const filter = parseDslFilter(clean);
 return filter.chips.length > 0 ? {kind: 'formula', expr: clean, filter} : {kind: 'formula', expr: clean};
}

/** Parsar hel Lager 3-regel (`när <villkor> → <åtgärd>`) med delad villkors-AST. */
export function parseDslRule(rawText) {
 const raw = String(rawText ?? '').trim();
 const arrow = findTopLevelToken(raw, ['→', '->', '=>']);
 if (!arrow) return null;
 const whenRaw = raw.slice(0, arrow.index).trim();
 const thenRaw = raw
  .slice(arrow.index + arrow.len)
  .replace(/^gör\s+/i, '')
  .trim();
 if (!thenRaw) return null;
 const when = parseDslCondition(whenRaw);
 const actions = splitTopLevel(thenRaw, '&')
  .flatMap(p => splitTopLevel(p, '+'))
  .map(s => s.trim())
  .filter(Boolean);
 return {kind: 'rule', raw, whenRaw, thenRaw, when, actions};
}

const PIPE_HEAD_RE =
 /^(?:mål|mal|goal|räkna|rakna|count|summa|sum|snitt|avg|medel|p50|median|min|max|per|gruppera|group|sortera|sort|begränsa|begransa|limit|visa|show)\b/i;

/** Parsar komplett 3-lagers Concept-DSL-sträng till entydig AST (Lager 1 filter, Lager 2 pipes, Lager 3 regel). */
export function parseConceptDsl(input = '') {
 const raw = String(input ?? '').trim();
 if (/^(?:när|nar|when)\s+/i.test(raw) || findTopLevelToken(raw, ['→', '->', '=>'])) {
  const rule = parseDslRule(raw);
  if (rule) return {layer: 3, raw, normalized: raw, filter: rule.when.filter || parseDslFilter(''), pipes: [], rule};
 }
 const segments = splitDslPipes(raw);
 const filterSeg = segments[0] && !PIPE_HEAD_RE.test(segments[0]) ? segments[0] : '';
 const pipes = (filterSeg ? segments.slice(1) : segments).map(parseDslPipeStage);
 return {layer: pipes.length > 0 ? 2 : 1, raw, normalized: raw, filter: parseDslFilter(filterSeg), pipes, rule: null};
}

const DSL_T = Object.freeze({SCOPE_ALIASES, SCOPE_LABELS, TYPE_ALIASES, SOURCE_ALIASES, STATUS_ALIASES, AGG_ALIASES, SORT_FIELD_ALIASES, VIEW_ALIASES});
export {DSL_T as DSL_SYNTAX_TABLES};
