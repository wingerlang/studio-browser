// Matchning av `/`-snabbkommandon och argument-autocomplete i Concept | Ark.

import {SAMPLE_SCHEMAS} from '../suite/datasets.mjs';
import {matchDemoSlashArgs} from './demoGallery.mjs';
import {ARK_SLASH_COMMANDS, buildArgResult, foldSv} from './slashCommandCatalog.mjs';
import {matchFillAutocomplete} from './slashCommandFill.mjs';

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

 // /demo [id]
 if (cmdFold === 'demo' || cmdFold === 'showcase' || cmdFold === 'galleri') {
  return matchDemoSlashArgs(argRaw, raw, argOffset);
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
