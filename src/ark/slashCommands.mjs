// Keyboard-first `/`-snabbkommandon direkt i Concept | Ark-celler.
// Ren ESM utan Node-beroenden; återanvänder befintlig autocomplete-motor och kompilerar till vanliga ops.

import {cellKey} from './formula.mjs';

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
   uiAction = 'open-rules';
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
