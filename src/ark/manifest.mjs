import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyArkOp} from './model.mjs';

export const ARK_MANIFEST = defineToolManifest({
 tool: 'ark',
 label: 'Concept | Ark',
 summary: 'Realtidskalkylark med blad, formler (=SUMMA, =OM), kolumntyper, namngivna intervall och KPI:er.',
 apply: (doc, op, actor) => applyArkOp(doc, op, actor),
 ops: {
  'ark:setTitle': {description: 'Byt titel på arbetsboken.', risk: 'write', params: {title: 'string'}},
  'ark:setTheme': {description: 'Byt tema.', risk: 'write', params: {theme: 'string'}},
  'ark:rerollSeed': {
   description: 'Slumpa om deterministiskt frö (alla eller namngiven grupp) för SLUMP/VAL/EXEMPEL-formler.',
   risk: 'write',
   params: {all: 'boolean?', group: 'string?', seed: 'string?'}
  },
  'sheet:add': {description: 'Lägg till ett nytt kalkylblad.', risk: 'write', params: {id: 'string?', name: 'string'}},
  'sheet:rename': {description: 'Byt namn på ett blad.', risk: 'write', params: {sheetId: 'string', name: 'string'}},
  'sheet:delete': {description: 'Ta bort ett kalkylblad.', risk: 'destructive', params: {sheetId: 'string'}},
  'sheet:setFrozen': {
   description: 'Frys rader eller kolumner överst/till vänster så att de alltid syns vid scrollning.',
   risk: 'write',
   params: {sheetId: 'string?', frozenRows: 'number?', frozenCols: 'number?'}
  },
  'formatRule:upsert': {
   description: 'Skapa eller uppdatera en regel för villkorlig färgsättning på bladet.',
   risk: 'write',
   params: {sheetId: 'string?', rule: 'object'}
  },
  'formatRule:delete': {
   description: 'Ta bort en regel för villkorlig färgsättning.',
   risk: 'destructive',
   params: {sheetId: 'string?', ruleId: 'string'}
  },
  'cell:set': {
   description: 'Sätt råvärde eller =formel i en cell (key t.ex. A1).',
   risk: 'write',
   params: {sheetId: 'string?', key: 'string', raw: 'string'}
  },
  'cell:batch': {description: 'Uppdatera flera celler på samma blad samtidigt.', risk: 'write', params: {sheetId: 'string?', changes: 'array'}},
  'cell:style': {
   description: 'Sätt stil (fetstil, färg, alignment) på celler.',
   risk: 'write',
   params: {sheetId: 'string?', keys: 'string[]', patch: 'object'}
  },
  'col:update': {description: 'Uppdatera kolumnrubrik, typ eller datastaplar.', risk: 'write', params: {sheetId: 'string?', col: 'number', patch: 'object'}},
  'row:update': {
   description: 'Uppdatera radhöjd för en eller flera rader.',
   risk: 'write',
   params: {sheetId: 'string?', row: 'number?', rows: 'number[]?', patch: 'object'}
  },
  'sheet:sort': {
   description: 'Sortera rader eller kolumner (asc/desc) eller återställ till normal ordning (none).',
   risk: 'write',
   params: {
    sheetId: 'string?',
    axis: 'string?',
    scope: 'string?',
    dir: 'string?',
    col: 'number?',
    row: 'number?',
    keepHeaderRow: 'boolean?',
    keepHeaderCol: 'boolean?'
   }
  },
  'row:insert': {description: 'Infoga rad.', risk: 'write', params: {sheetId: 'string?', atRow: 'number?'}},
  'col:insert': {description: 'Infoga kolumn.', risk: 'write', params: {sheetId: 'string?', atCol: 'number?'}},
  'range:upsert': {
   description: 'Skapa eller uppdatera ett namngivet cellintervall (med stabilt id och visibility: org | public-approved).',
   risk: 'write',
   params: {id: 'string?', sheetId: 'string?', name: 'string', range: 'string', visibility: 'string?', kind: 'string?'}
  },
  'range:delete': {
   description: 'Ta bort ett namngivet cellintervall (via id eller name).',
   risk: 'destructive',
   params: {id: 'string?', sheetId: 'string?', name: 'string?'}
  },
  'table:create': {
   description: 'Gör ett cellområde till en strukturerad sök- och sorteringsbar tabell.',
   risk: 'write',
   params: {sheetId: 'string?', id: 'string?', name: 'string?', range: 'string', bandedRows: 'boolean?', showTotalsRow: 'boolean?'}
  },
  'table:update': {
   description: 'Uppdatera namn, ränder, summeringsrad eller område på en tabell.',
   risk: 'write',
   params: {sheetId: 'string?', tableId: 'string', patch: 'object'}
  },
  'table:delete': {
   description: 'Ta bort tabellramen (behåller all cell-data).',
   risk: 'destructive',
   params: {sheetId: 'string?', tableId: 'string'}
  },
  'table:sort': {
   description: 'Sortera dataraderna i en strukturerad tabell (asc/desc) eller återställ till normal ordning (none).',
   risk: 'write',
   params: {sheetId: 'string?', tableId: 'string', col: 'number?', dir: 'string?'}
  },
  'chart:upsert': {
   description: 'Skapa eller uppdatera ett interaktivt diagram kopplat till ett cellområde.',
   risk: 'write',
   params: {
    sheetId: 'string?',
    id: 'string?',
    title: 'string?',
    chartType: 'string?',
    range: 'string',
    placement: 'string?',
    x: 'number?',
    y: 'number?',
    width: 'number?',
    height: 'number?',
    showValues: 'boolean?',
    showLegend: 'boolean?'
   }
  },
  'chart:delete': {
   description: 'Ta bort ett diagram från bladet.',
   risk: 'destructive',
   params: {sheetId: 'string?', chartId: 'string'}
  },
  'ark:goalSeek': {
   description: 'Målsökning (solveGoalSeek -> cell:set): beräknar vilket indatavärde i byKey som ger målvärdet i targetKey.',
   risk: 'write',
   params: {sheetId: 'string?', targetKey: 'string', targetValue: 'number|string', byKey: 'string'}
  },
  'scenario:save': {
   description: 'Spara nuvarande indatavärden som ett scenario-snapshot (t.ex. Bas, Optimistisk, Kris).',
   risk: 'write',
   params: {id: 'string?', name: 'string', description: 'string?', visibility: 'string?', setBase: 'boolean?', sheetValues: 'object?'}
  },
  'scenario:apply': {
   description: 'Växla aktivt scenario utan att skriva över formler.',
   risk: 'write',
   params: {id: 'string', name: 'string?'}
  },
  'scenario:delete': {
   description: 'Ta bort ett sparat scenario.',
   risk: 'destructive',
   params: {id: 'string'}
  },
  'widget:upsert': {
   description: 'Skapa eller uppdatera ett inbäddningsbart interaktivt kalkylverktyg (slider/toggle/select/scenario-switch/kpi).',
   risk: 'write',
   params: {id: 'string?', kind: 'string', title: 'string?', sheetId: 'string?', cellKey: 'string?', visibility: 'string?'}
  },
  'widget:delete': {
   description: 'Ta bort ett interaktivt kalkylverktyg.',
   risk: 'destructive',
   params: {id: 'string'}
  }
 },
 summarize(doc, {focusId = null} = {}) {
  const sheets = Object.values(doc.sheets || {});
  const target = (focusId && doc.sheets?.[focusId]) || doc.sheets?.[doc.activeSheetId] || sheets[0];
  const sampleCells = [];
  if (target?.cells) {
   for (const [key, cell] of Object.entries(target.cells).slice(0, 35)) {
    sampleCells.push({key, raw: cell?.raw ?? '', kpi: Boolean(cell?.kpi)});
   }
  }
  const sheetList = sheets.map(s => ({
   id: s.id,
   name: s.name,
   filledCells: Object.keys(s.cells || {}).length,
   namedRanges: Object.keys(s.namedRanges || {})
  }));
  const scenarios = Object.values(doc.scenarios || {}).map(s => ({
   id: s.id,
   name: s.name,
   visibility: s.visibility || 'org',
   active: s.id === doc.activeScenarioId,
   base: s.id === doc.baseScenarioId
  }));
  const widgets = Object.values(doc.widgets || {}).map(w => ({
   id: w.id,
   kind: w.kind,
   title: w.title,
   cellKey: w.cellKey,
   visibility: w.visibility || 'org'
  }));
  const lines = [
   `# Ark: ${doc.title || 'Ark'} (${doc.id || ''})`,
   `Blad (${sheets.length}): ${sheetList.map(s => `${s.name} [${s.id}] (${s.filledCells} celler)`).join(', ')}`,
   ...(scenarios.length
    ? [`Scenarier (${scenarios.length}): ${scenarios.map(s => `${s.name}${s.active ? ' ★aktivt' : ''}${s.base ? ' [Bas]' : ''}`).join(', ')}`]
    : []),
   ...(widgets.length ? [`Widgets (${widgets.length}): ${widgets.map(w => `${w.title} (${w.kind})`).join(', ')}`] : []),
   ...(target ? [`Aktivt blad [${target.id}]: ${target.name}`, ...sampleCells.slice(0, 20).map(c => `- ${c.key}: ${c.raw}${c.kpi ? ' ★KPI' : ''}`)] : [])
  ];
  return {
   data: {
    title: doc.title,
    activeSheetId: doc.activeSheetId,
    activeScenarioId: doc.activeScenarioId || null,
    sheets: sheetList,
    scenarios,
    widgets,
    sampleCells
   },
   markdown: lines.join('\n')
  };
 }
});
