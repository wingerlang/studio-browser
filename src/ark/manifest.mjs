import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyArkOp} from './model.mjs';

export const ARK_MANIFEST = defineToolManifest({
 tool: 'ark',
 label: 'Concept | Ark',
 summary: 'Realtidskalkylark med blad, formler (=SUMMA, =OM), kolumntyper, namngivna intervall och KPI:er.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'setCell', 'pingMention', 'rollDice', 'toast'],
 apply: (doc, op, actor) => applyArkOp(doc, op, actor),
 ops: {
  'ark:setTitle': {description: 'Byt titel på arbetsboken.', risk: 'write', params: {title: 'string'}},
  'ark:setTheme': {description: 'Byt tema.', risk: 'write', params: {theme: 'string'}},
  'ark:setWatermark': {description: 'Uppdatera vattenmärke för arbetsboken.', risk: 'write', params: {watermark: 'object?'}},
  'ark:setTimer': {description: 'Starta eller stoppa timer på arbetsboken.', risk: 'write', params: {timer: 'object?'}},
  'ark:setPermissions': {description: 'Ändra redigeringsbehörighet för arbetsboken.', risk: 'write', params: {permissions: 'object'}},
  'ark:rerollSeed': {
   description: 'Slumpa om deterministiskt frö (alla eller namngiven grupp) för SLUMP/VAL/EXEMPEL-formler.',
   risk: 'write',
   params: {all: 'boolean?', group: 'string?', seed: 'string?'}
  },
  'ark:restoreSnapshot': {
   description: 'Återställ arbetsboken till en sparad ögonblicksbild.',
   risk: 'write',
   params: {snapshot: 'object', targetStep: 'number?', reason: 'string?'}
  },
  'sheet:add': {description: 'Lägg till ett nytt kalkylblad.', risk: 'write', params: {id: 'string?', name: 'string'}},
  'sheet:rename': {description: 'Byt namn på ett blad.', risk: 'write', params: {sheetId: 'string', name: 'string'}},
  'sheet:duplicate': {description: 'Duplicera ett befintligt kalkylblad.', risk: 'write', params: {sheetId: 'string', id: 'string?', name: 'string?'}},
  'sheet:setActive': {description: 'Byt aktivt kalkylblad.', risk: 'write', params: {sheetId: 'string'}},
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
  'ruleTemplate:save': {
   description: 'Spara en återanvändbar regelmall i arbetsboken.',
   risk: 'write',
   params: {sheetId: 'string?', template: 'object?', name: 'string?', scope: 'string?', rules: 'array?'}
  },
  'ruleTemplate:delete': {
   description: 'Ta bort en sparad regelmall.',
   risk: 'destructive',
   params: {id: 'string'}
  },
  'ruleTemplate:apply': {
   description: 'Applicera en regelmall på en rad, kolumn, markering eller hela bladet.',
   risk: 'write',
   params: {sheetId: 'string?', templateId: 'string?', rules: 'array?', scope: 'string?', replaceScope: 'boolean?'}
  },
  'cell:set': {
   description: 'Sätt råvärde eller =formel i en cell (key t.ex. A1).',
   risk: 'write',
   params: {sheetId: 'string?', key: 'string', raw: 'string'}
  },
  'cell:batch': {description: 'Uppdatera flera celler på samma blad samtidigt.', risk: 'write', params: {sheetId: 'string?', changes: 'array'}},
  'cell:merge': {
   description: 'Slå ihop ett cellområde (t.ex. A1:C2) till en cell med kontextsmart strategi.',
   risk: 'write',
   params: {sheetId: 'string?', range: 'string', strategy: 'string?', separator: 'string?', joinValues: 'boolean?'}
  },
  'cell:unmerge': {
   description: 'Dela upp sammanslagna celler i ett område eller en cell.',
   risk: 'write',
   params: {sheetId: 'string?', range: 'string?', key: 'string?'}
  },
  'cell:setMerges': {description: 'Ersätt sammanslagna cellområden på bladet.', risk: 'write', params: {sheetId: 'string?', merges: 'array'}},
  'cell:toggleCheckbox': {description: 'Växla kryssruta i en cell.', risk: 'write', params: {sheetId: 'string?', key: 'string'}},
  'cell:style': {
   description: 'Sätt stil (fetstil, färg, alignment) på celler.',
   risk: 'write',
   params: {sheetId: 'string?', keys: 'string[]', patch: 'object'}
  },
  'col:update': {
   description: 'Uppdatera kolumnrubrik, typ, bredd eller datastaplar.',
   risk: 'write',
   params: {sheetId: 'string?', col: 'number?', cols: 'number[]?', widths: 'object?', patch: 'object?'}
  },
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
  'row:delete': {description: 'Ta bort rad.', risk: 'destructive', params: {sheetId: 'string?', row: 'number'}},
  'col:insert': {description: 'Infoga kolumn.', risk: 'write', params: {sheetId: 'string?', atCol: 'number?'}},
  'col:delete': {description: 'Ta bort kolumn.', risk: 'destructive', params: {sheetId: 'string?', col: 'number'}},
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
  'target:lock': {
   description: 'Lås en formelcell till ett önskat målvärde och böj vald elastisk indatacell automatiskt.',
   risk: 'write',
   params: {sheetId: 'string?', targetKey: 'string', targetValue: 'number', byKey: 'string?', minBound: 'number?', maxBound: 'number?'}
  },
  'target:unlock': {
   description: 'Lås upp ett låst målvärde på bladet.',
   risk: 'write',
   params: {sheetId: 'string?', targetKey: 'string'}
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
  },
  'widget.update': {
   description: 'Uppdatera inbäddad live-widget (timer, poll, etc.).',
   risk: 'write',
   params: {id: 'string', kind: 'string', action: 'string?'}
  },
  'proposal:create': {
   description: 'Skapa en isolerad förslagsgren (sandlåda/AI) utan att skriva direkt i arket.',
   risk: 'write',
   params: {id: 'string?', title: 'string?', summary: 'string?', source: 'string?', ops: 'array'}
  },
  'proposal:accept': {
   description: 'Verkställ ett godkänt förslag till aktiva arket.',
   risk: 'write',
   params: {id: 'string', remove: 'boolean?'}
  },
  'proposal:discard': {
   description: 'Kasta ett väntande förslag.',
   risk: 'destructive',
   params: {id: 'string'}
  },
  'projection:bind': {
   description: 'Koppla ett kalkylblad till ett Board-rum i 1:1-projektion.',
   risk: 'write',
   params: {sheetId: 'string?', binding: 'object'}
  },
  'projection:unbind': {
   description: 'Koppla loss en aktiv 1:1-projektion från bladet.',
   risk: 'destructive',
   params: {sheetId: 'string?', id: 'string?', sourceRoomId: 'string?'}
  },
  'projection:syncSheet': {
   description: 'Synka projicerade rader, celler och itemMeta atomiskt från liveProjection.',
   risk: 'write',
   params: {sheetId: 'string?', sheetPatch: 'object', binding: 'object?'}
  },
  'multiverse:collapse': {
   description: 'Fäll ihop en multiversum-cell (A | B) till vald värld (a eller b).',
   risk: 'write',
   params: {sheetId: 'string?', key: 'string', branch: 'string'}
  },
  'groupEstimate:configure': {
   description: 'Aktivera eller konfigurera multiplayer-gruppgissning på en cell.',
   risk: 'write',
   params: {
    sheetId: 'string?',
    key: 'string',
    enabled: 'boolean?',
    min: 'number?',
    max: 'number?',
    step: 'number?',
    unit: 'string?',
    label: 'string?',
    revealed: 'boolean?'
   }
  },
  'groupEstimate:submit': {
   description: 'Skicka in deltagarens gissningsvärde i en gruppgissningscell.',
   risk: 'write',
   params: {sheetId: 'string?', key: 'string', value: 'number', actorId: 'string?', actorName: 'string?'}
  },
  'groupEstimate:reveal': {
   description: 'Avslöja eller dölj insamlade gruppgissningar för en cell.',
   risk: 'write',
   params: {sheetId: 'string?', key: 'string', revealed: 'boolean'}
  },
  'groupEstimate:remove': {
   description: 'Ta bort gruppgissning från en cell.',
   risk: 'destructive',
   params: {sheetId: 'string?', key: 'string'}
  },
  ...itemMetaManifestOps({sheetId: 'string?', key: 'string?', row: 'number?'})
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
