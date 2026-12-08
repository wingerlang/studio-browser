// De 3 första offline-deterministiska demo-paketen för Concept Showcase (T-1777):
// 1. Pulsande Timer & Impuls-fabrik
// 2. Lås Vinsten & Kretskort
// 3. Inline Multiversum & Monte Carlo
// Ren ESM utan DOM- eller cirkulära beroenden (< 500 rader).

import {applyArkOp, createArkState} from './model.mjs';

/** @typedef {import('../types/ark.d.mts').ArkDoc} ArkDoc */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */
/** @typedef {import('../types/suite.d.mts').DemoBundleSpec} DemoBundleSpec */

const DEMO_ADMIN = Object.freeze({id: 'demo:facilitator', name: 'Facilitator (Demo)', role: 'admin'});

function applyOps(doc, ops) {
 let cur = doc;
 for (const op of ops) cur = applyArkOp(cur, op, DEMO_ADMIN);
 return cur;
}

/** Bygger demo 1: Pulsande Timer & Impuls-fabrik. @returns {DemoBundleSpec} */
export function buildTimerImpulseFactoryDemo() {
 let ark = createArkState({id: 'demo_timer_impulse', title: '⏱ Pulsande Timer & Impuls-fabrik'});
 const sid = ark.activeSheetId;
 ark = applyOps(ark, [
  {type: 'col:update', sheetId: sid, col: 0, patch: {title: 'Komponent', width: 190}},
  {type: 'col:update', sheetId: sid, col: 1, patch: {title: 'Live-objekt / Värde', width: 210}},
  {type: 'col:update', sheetId: sid, col: 2, patch: {title: 'Impuls-formel', width: 170}},
  {type: 'col:update', sheetId: sid, col: 3, patch: {title: 'Status', width: 160}},
  {
   type: 'cell:batch',
   sheetId: sid,
   changes: [
    {key: 'A1', raw: 'Komponent', bold: true},
    {key: 'B1', raw: 'Live-objekt / Värde', bold: true},
    {key: 'C1', raw: 'Impuls-formel', bold: true},
    {key: 'D1', raw: 'Status', bold: true},
    {key: 'A2', raw: 'Tidsbox (5 min)'},
    {key: 'B2', raw: '[[timer:t_demo_round|5m|Sprint-runda]]'},
    {key: 'C2', raw: '=TOSECONDS(B2)'},
    {key: 'D2', raw: '=OM(C2=0; "Låst & Avslöjad"; "Aktiv runda")'},
    {key: 'A3', raw: 'Återstående minuter'},
    {key: 'B3', raw: '=TOMINUTES(B2)'},
    {key: 'C3', raw: '=C2*10'},
    {key: 'D3', raw: '=OM(C2>60; "Tid kvar"; "Slutspurt")'},
    {key: 'A4', raw: 'Tärningsslag (2d6)'},
    {key: 'B4', raw: '{{2d6#demo}}'},
    {key: 'C4', raw: '=TONUMBER(B4)*100'},
    {key: 'D4', raw: '=OM(TONUMBER(B4)>=7; "Hög rullning"; "Normal")'},
    {key: 'A5', raw: 'Total impuls-poäng', bold: true},
    {key: 'B5', raw: '=C3+C4', bold: true, kpi: true, kpiLabel: 'Total impuls-poäng'},
    {key: 'C5', raw: '=KONTROLL(B5>=0; "Impuls måste vara >= 0"; "Impuls OK")'},
    {key: 'D5', raw: '="⚡ Live"'}
   ]
  }
 ]);
 ark = {
  ...ark,
  isDemo: true,
  liveWidgets: {
   t_demo_round: {kind: 'timer', id: 't_demo_round', durationMs: 300_000, remainingMs: 180_000, running: false, label: 'Sprint-runda'},
   'dice:sheet_1:B4:demo': {kind: 'dice', id: 'dice:sheet_1:B4:demo', count: 2, sides: 6, spec: '2d6', rolls: [4, 3], total: 7, rolled: true, rollCount: 1}
  }
 };

 const facilitate = /** @type {FacilitateState} */ ({
  enabled: true,
  recipeId: 'edit-lock-reveal',
  locked: false,
  revealHidden: false,
  showHidden: false,
  showVotes: false,
  showAuthors: true,
  anonymous: false,
  activePhaseId: 'edit',
  phaseIndex: 0,
  timer: {durationMs: 300_000, remainingMs: 180_000, running: false, label: 'Sprint-runda'},
  phases: [
   {id: 'edit', label: 'Öppen runda', durationMs: 300_000, lockEditing: false, revealHidden: false, showVotes: false, showHidden: false},
   {id: 'reveal', label: 'Låst & avslöjad', durationMs: 0, lockEditing: true, revealHidden: true, showVotes: true, showHidden: true}
  ],
  rules: [
   {
    id: 'r_demo_timer_zero',
    label: 'när Timer = 0 → lås & avslöja',
    enabled: true,
    when: {kind: 'timer_zero', op: '=', value: 0},
    then: [
     {kind: 'advanceStagePhase', targetId: 'reveal', value: 'reveal'},
     {kind: 'lockEditing', value: true},
     {kind: 'revealHidden', value: true},
     {kind: 'toast', message: 'Timer = 0 — runda låst och resultat avslöjat!'}
    ],
    edgeTriggered: true
   }
  ]
 });
 ark.facilitate = structuredClone(facilitate);

 return {
  id: 'timer-impulse-factory',
  title: 'Pulsande Timer & Impuls-fabrik',
  subtitle: '[[timer:...]], {{2d6}}, =TOSECONDS & auto-lås när Timer = 0',
  description: 'Visar levande timer- och tärnings-tokens kopplade till kedjade formler (=TOSECONDS, =TONUMBER) och automatisk facilitate-fasväxling.',
  category: 'Reaktivitet & Automatik',
  icon: '⏱',
  primaryTool: 'ark',
  tools: ['ark'],
  seed: 'demo_timer_impulse_v1',
  tags: ['timer', 'dice', 'toseconds', 'facilitate', 'impuls'],
  docs: {ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark))},
  facilitate,
  steps: [
   {
    id: 'roll-dice',
    title: 'Slå 2d6-tärningen deterministiskt',
    detail: 'Rullar {{2d6#demo}} med fast seed och skickar impuls vidare genom =TONUMBER(B4)*100 till totalpoängen.',
    tool: 'ark',
    op: {type: 'widget.update', id: 'dice:sheet_1:B4:demo', kind: 'dice', action: 'roll', count: 2, sides: 6, seed: 'showcase_roll_1'}
   },
   {
    id: 'timer-to-zero',
    title: 'Kör ner timern till 0 sekunder',
    detail: 'Sätter Sprint-rundans timer till 0 så =TOSECONDS(B2) blir 0 och facilitate-regeln "Timer = 0 → lås & avslöja" triggas.',
    tool: 'ark',
    op: {type: 'widget.update', id: 't_demo_round', kind: 'timer', action: 'set', durationMs: 0}
   },
   {
    id: 'facilitate-reveal',
    title: 'Lås & avslöja fas via Facilitate',
    detail: 'Evaluerar timer_zero-villkoret så rutan blir skrivskyddad och dolda resultat avslöjas.',
    tool: 'ark',
    op: {type: 'demo:evaluateFacilitateTimerZero'}
   }
  ]
 };
}

/** Bygger demo 2: Lås Vinsten & Kretskort. @returns {DemoBundleSpec} */
export function buildLockProfitCircuitDemo() {
 let ark = createArkState({id: 'demo_lock_profit', title: '🔒 Lås Vinsten & ⚡ Kretskort'});
 const sid = ark.activeSheetId;
 ark = applyOps(ark, [
  {type: 'col:update', sheetId: sid, col: 0, patch: {title: 'Nyckelpost', width: 200}},
  {type: 'col:update', sheetId: sid, col: 1, patch: {title: 'Kalkylvärde', type: 'currency', currency: 'SEK', decimals: 0, width: 170}},
  {type: 'col:update', sheetId: sid, col: 2, patch: {title: 'Roll i kretsen', width: 230}},
  {
   type: 'cell:batch',
   sheetId: sid,
   changes: [
    {key: 'A1', raw: 'Nyckelpost', bold: true},
    {key: 'B1', raw: 'Kalkylvärde', bold: true},
    {key: 'C1', raw: 'Roll i kretsen', bold: true},
    {key: 'A2', raw: 'Timpris (kr/h)'},
    {key: 'B2', raw: '1350'},
    {key: 'C2', raw: 'Elastisk hävstång (löses baklänges)'},
    {key: 'A3', raw: 'Debiterbara timmar'},
    {key: 'B3', raw: '140', format: 'number'},
    {key: 'C3', raw: 'Reglerbart invärde'},
    {key: 'A4', raw: 'Fasta kostnader'},
    {key: 'B4', raw: '84000'},
    {key: 'C4', raw: 'Fast baslast'},
    {key: 'A5', raw: 'Omsättning'},
    {key: 'B5', raw: '=B2*B3'},
    {key: 'C5', raw: 'Mellanliggande formel'},
    {key: 'A6', raw: 'Rörelsevinst', bold: true},
    {key: 'B6', raw: '=B5-B4', bold: true, kpi: true, kpiLabel: 'Rörelsevinst'},
    {key: 'C6', raw: '🔒 Låst mål (105 000 kr)'},
    {key: 'A7', raw: 'Vinstmarginal'},
    {key: 'B7', raw: '=B6/B5', format: 'percent'},
    {key: 'C7', raw: 'Utdata / marginal'}
   ]
  },
  {type: 'target:lock', sheetId: sid, targetKey: 'B6', targetValue: 105000, byKey: 'B2'}
 ]);
 ark.isDemo = true;

 return {
  id: 'lock-profit-circuit',
  title: 'Lås Vinsten & Kretskort',
  subtitle: 'Låst målvinst (🔒) med elastisk Timpris-hävstång i ⚡ Kretskortsvy',
  description:
   'SaaS-/konsultkalkyl redo för Kretskortsvy. Rörelsevinsten är låst vid 105 000 kr — justera timmar eller kostnader så räknas Timpris ut baklänges.',
  category: 'Kretskort & Målsök',
  icon: '🔒',
  primaryTool: 'ark',
  tools: ['ark'],
  seed: 'demo_lock_profit_v1',
  tags: ['reversesolve', 'lock', 'circuit', 'kpi'],
  docs: {ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark))},
  steps: [
   {
    id: 'adjust-hours',
    title: 'Sänk debiterbara timmar till 120 h',
    detail: 'Eftersom Rörelsevinst (B6) är låst till 105 000 kr tvingas Timpris (B2) upp baklänges för att hålla målvinsten.',
    tool: 'ark',
    op: {type: 'cell:set', sheetId: sid, key: 'B3', raw: '120'}
   },
   {
    id: 'increase-cost',
    title: 'Höj fasta kostnader till 99 000 kr',
    detail: 'Kretsen löser återigen baklänges via den elastiska hävstången Timpris så vinsten förblir exakt 105 000 kr.',
    tool: 'ark',
    op: {type: 'cell:set', sheetId: sid, key: 'B4', raw: '99000'}
   }
  ]
 };
}

/** Bygger demo 3: Inline Multiversum & Monte Carlo. @returns {DemoBundleSpec} */
export function buildMultiverseMonteCarloDemo() {
 let ark = createArkState({id: 'demo_multiverse_mc', title: '⚖️ Inline Multiversum & Monte Carlo'});
 const sid = ark.activeSheetId;
 ark = applyOps(ark, [
  {type: 'col:update', sheetId: sid, col: 0, patch: {title: 'Scenario / Post', width: 215}},
  {type: 'col:update', sheetId: sid, col: 1, patch: {title: 'Osäkerhet / Multiversum', width: 185}},
  {type: 'col:update', sheetId: sid, col: 2, patch: {title: 'P10 (Pessimistisk)', type: 'currency', currency: 'SEK', decimals: 0, width: 150}},
  {type: 'col:update', sheetId: sid, col: 3, patch: {title: 'P50 (Median)', type: 'currency', currency: 'SEK', decimals: 0, width: 150}},
  {type: 'col:update', sheetId: sid, col: 4, patch: {title: 'P90 (Optimistisk)', type: 'currency', currency: 'SEK', decimals: 0, width: 150}},
  {
   type: 'cell:batch',
   sheetId: sid,
   changes: [
    {key: 'A1', raw: 'Scenario / Post', bold: true},
    {key: 'B1', raw: 'Indata / Multiversum', bold: true},
    {key: 'C1', raw: 'P10', bold: true},
    {key: 'D1', raw: 'P50', bold: true},
    {key: 'E1', raw: 'P90', bold: true},
    {key: 'A2', raw: 'Projektintäkt (A | B)'},
    {key: 'B2', raw: '100k | 160k', format: 'currency'},
    {key: 'C2', raw: '=B2*0.9'},
    {key: 'D2', raw: '=B2'},
    {key: 'E2', raw: '=B2*1.1'},
    {key: 'A3', raw: 'Leveranskostnad (Intervall)'},
    {key: 'B3', raw: '100k..150k', format: 'currency'},
    {key: 'C3', raw: '=P10(B3)'},
    {key: 'D3', raw: '=P50(B3)'},
    {key: 'E3', raw: '=P90(B3)'},
    {key: 'A4', raw: 'Tilläggstjänster (Normal)'},
    {key: 'B4', raw: 'Normal(120k, 15k)', format: 'currency'},
    {key: 'C4', raw: '=P10(B4)'},
    {key: 'D4', raw: '=P50(B4)'},
    {key: 'E4', raw: '=P90(B4)'},
    {key: 'A5', raw: 'Nettoutfall', bold: true},
    {key: 'B5', raw: '=B2+B4-B3', bold: true, kpi: true, kpiLabel: 'Nettoutfall', format: 'currency'},
    {key: 'C5', raw: '=P10(B5)'},
    {key: 'D5', raw: '=P50(B5)'},
    {key: 'E5', raw: '=P90(B5)'},
    {key: 'A6', raw: 'Sannolikhet överskott (>0)'},
    {key: 'B6', raw: '=CHANS(B5; ">0")', format: 'percent'}
   ]
  },
  {
   type: 'chart:upsert',
   sheetId: sid,
   id: 'ch_mv_demo',
   title: 'Värld A vs Värld B & Nettoutfall',
   chartType: 'bar',
   range: 'A1:E5',
   x: 56,
   y: 236,
   width: 460,
   height: 260
  }
 ]);
 ark.isDemo = true;

 return {
  id: 'multiverse-montecarlo',
  title: 'Inline Multiversum & Monte Carlo',
  subtitle: '100k | 160k · 100k..150k · Normal(120k, 15k) + diagram-skugga',
  description:
   'Kör parallella världar (Värld A vs Värld B) ovanpå stokastiska intervall- och normalfördelningar med P10/P50/P90, sannolikhetskontroll och känslighetsdrivare.',
  category: 'Simulering & Scenarier',
  icon: '⚖️',
  primaryTool: 'ark',
  tools: ['ark'],
  seed: 'demo_multiverse_mc_v1',
  tags: ['multiverse', 'montecarlo', 'p10', 'p50', 'p90', 'sensitivity'],
  docs: {ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark))},
  steps: [
   {
    id: 'collapse-world-b',
    title: 'Fäll ihop multiversum till Värld B (160k)',
    detail: 'Väljer den ambitiösa prismodellen (160 000 kr) i cell B2 och räknar om hela Monte Carlo-simuleringen.',
    tool: 'ark',
    op: {type: 'cell:set', sheetId: sid, key: 'B2', raw: '160 000 kr'}
   },
   {
    id: 'tighten-cost',
    title: 'Minska leveransosäkerheten till 95k..125k',
    detail: 'Smalnar av kostnadsintervallet i B3 så P10- och P90-bandet dras ihop och överskottssannolikheten stiger.',
    tool: 'ark',
    op: {type: 'cell:set', sheetId: sid, key: 'B3', raw: '95k..125k'}
   }
  ]
 };
}
