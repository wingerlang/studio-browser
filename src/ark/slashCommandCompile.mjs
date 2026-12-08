// Kompilering av `/`-snabbkommandon till Ark-operationer (`ops`) och UI-åtgärder (`uiAction`).

import {LIVE_WIDGET_CATALOG, createTimerToken} from '../suite/liveWidgets.mjs';
import {getDemoBundle} from './demoGallery.mjs';
import {compileFillDsl} from './fillDsl.mjs';
import {parseSimpleRules} from './formatRules.mjs';
import {cellKey} from './formula.mjs';
import {ARK_SLASH_COMMANDS, foldSv} from './slashCommandCatalog.mjs';
import {matchSlashCommands} from './slashCommandMatch.mjs';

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

  case 'tidslinje':
   uiAction = 'toggle-timeline';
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

  case 'demo': {
   const picked = effectiveArg ? getDemoBundle(effectiveArg) : null;
   if (effectiveArg && !picked) return {ok: false, error: `Okänt demo "${effectiveArg}". Skriv /demo för galleriet.`};
   uiAction = 'open-demo-gallery';
   uiPayload = picked ? {demoId: picked.id} : {};
   toast = picked ? `Startar demo i sandlåda: ${picked.title}` : 'Öppnar Concept Showcase Demo-galleri';
   break;
  }

  default: {
   const wfEntry = LIVE_WIDGET_CATALOG.find(w => `widget-${w.kind}` === cmd.id);
   if (wfEntry) {
    const token = wfEntry.createDefaultToken(effectiveArg || '');
    ops.push({type: 'cell:set', sheetId: sid, key, raw: token});
    toast = `Widget infogad (${token})`;
    break;
   }
   return {ok: false, error: 'Okänt snabbkommando.'};
  }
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
