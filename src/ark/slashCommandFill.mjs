// Generatorpresets och kontextkänslig autocomplete för `/fill ...` i Concept | Ark.

import {compileFillDsl} from './fillDsl.mjs';
import {colIndexToLabel} from './formula.mjs';
import {buildArgResult, foldSv} from './slashCommandCatalog.mjs';

function scoreFillCandidate(qFold, item) {
 if (!qFold) return 10;
 const fields = [item.name, item.token, item.insertText, ...(item.aliases || [])].filter(Boolean).map(foldSv);
 if (fields.some(f => f === qFold)) return 100;
 if (fields.some(f => f.startsWith(qFold))) return 85;
 if (fields.some(f => f.includes(qFold))) return 60;
 return foldSv(item.desc).includes(qFold) ? 30 : 0;
}

const colGen = (id, syntax, example, category, aliases, desc, extra = {}) => ({
 id,
 token: extra.token ?? id,
 insertText: extra.insertText ?? id,
 syntax,
 example,
 category,
 aliases,
 desc,
 ...(extra.selectRange ? {selectRange: extra.selectRange} : {})
});

export const FILL_COLUMN_GENERATORS = Object.freeze([
 colGen('namn', 'namn', 'Astrid Lindqvist', 'Data', ['name', 'person'], 'Fullständigt svenskt namn'),
 colGen('förnamn', 'förnamn', 'Elias', 'Data', ['fornamn', 'first_name'], 'Svenskt förnamn'),
 colGen('efternamn', 'efternamn', 'Bergström', 'Data', ['last_name'], 'Svenskt efternamn'),
 colGen('stad', 'stad / ort', 'Göteborg', 'Data', ['ort', 'city'], 'Svensk stad / ort'),
 colGen('roll', 'roll', 'Tech Lead', 'Data', ['role'], 'Yrkesroll i projekt/konsultteam'),
 colGen('kund', 'kund / företag', 'Nordvik Energi AB', 'Data', ['företag', 'foretag', 'company', 'org'], 'Syntetiskt svenskt kund-/företagsnamn'),
 colGen('projekt', 'projekt', 'Dataplattform Q3', 'Data', ['project'], 'Projektnamn'),
 colGen('status', 'status', 'Pågår', 'Data', [], 'Statusetikett (Klart, Pågår, Att göra, Blockerad)'),
 colGen('epost', 'epost / e-post', 'namn@sample.se', 'Data', ['e-post', 'email'], 'Syntetisk e-postadress'),
 colGen('telefon', 'telefon', '070-000 42 18', 'Data', ['phone'], 'Syntetiskt svenskt mobilnummer'),
 colGen('lorem', 'lorem / kommentar', 'Fokus på snabb leverans…', 'Data', ['text', 'kommentar'], 'Svensk kommentar / anteckning'),
 colGen('månader', 'månader', 'Januari, Februari…', 'Sekvens', ['manader', 'months', 'månad', 'manad'], 'Månadsnamn i ordning (Jan–Dec)'),
 colGen('veckodagar', 'veckodagar', 'Måndag, Tisdag…', 'Sekvens', ['weekdays', 'dag'], 'Veckodagar i ordning (Mån–Sön)'),
 colGen('kvartal', 'kvartal', 'Q1, Q2, Q3, Q4', 'Sekvens', ['quarters'], 'Kvartal i ordning'),
 colGen('bokstav', 'bokstav', 'A, B, C…', 'Sekvens', ['alpha'], 'Löpande bokstavsserie'),
 colGen('rad', 'rad / index', '1, 2, 3…', 'Sekvens', ['index', 'nr'], 'Radnummer (1, 2, 3…)'),
 colGen('serie', 'serie(start..steg)', '1, 2, 3…', 'Sekvens', ['seq'], 'Talföljd serie(start..steg), t.ex. serie(10..5)', {
  insertText: 'serie(1..1)',
  selectRange: [6, 10]
 }),
 colGen('datum', 'datum(ÅÅÅÅ-MM-DD)', '2026-01-01, +1d…', 'Sekvens', ['date'], 'Löpande datum dag för dag från startdatum', {
  insertText: 'datum(2026-01-01)',
  selectRange: [6, 16]
 }),
 colGen('ålder', 'ålder(min..max)', '24–62', 'Slump', ['alder', 'age'], 'Slumpad ålder inom intervall', {
  insertText: 'ålder(24..62)',
  selectRange: [6, 12]
 }),
 colGen('slump', 'slump(min..max)', '=SLUMP(100;500)', 'Slump', ['rand', 'random'], 'Live =SLUMP(min;max) (kan slumpas om)', {
  insertText: 'slump(100..500)',
  selectRange: [6, 14]
 }),
 colGen('val', 'val(A;B;C)', '=VAL("Ja";"Nej";…)', 'Slump', ['pick'], 'Slumpat val bland egna alternativ', {
  insertText: 'val(Ja;Nej;Kanske)',
  selectRange: [4, 17]
 }),
 colGen('intervall', 'min..max', 'Heltal 1–100', 'Slump', ['intervall', 'range'], 'Statiskt slumpintervall min..max', {
  token: '1..100',
  insertText: '1..100',
  selectRange: [0, 6]
 }),
 colGen('prev*1.1', 'prev*1.1', '=B2*1.1', 'Formel', ['prev', 'föregående', 'foregaende'], 'Formel relativt föregående rad (+10%)'),
 colGen('2*prev', '2*prev', '=2*B2', 'Formel', ['dubbla', 'prev'], 'Fördubbla föregående rad'),
 colGen('rad*10', 'rad*10', '10, 20, 30…', 'Formel', ['row'], 'Beräknat från radnummer')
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
