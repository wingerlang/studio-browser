// De 3 tvärsvits-baserade offline-deterministiska demo-paketen för Concept Showcase (T-1777):
// 4. Board <-> Ark Live 1:1 Sprint & Budget
// 5. Pulse -> Ark -> Deck Storskärms-sim (inkl. liveStage QR Mobilmorfning)
// 6. Mindmap-träd + Kalenderkapacitet & Notes Levande Prosa
// Ren ESM utan DOM- eller cirkulära beroenden (< 500 rader).

import {createLiveProjectionBinding, projectBoardToArk} from '../core/liveProjection.mjs';
import {createMindmapArkBinding, projectMindmapToArk} from '../core/mindmapArkBridge.mjs';
import {applyDeckOp, createDeckState, makeSlide} from '../deck/model.mjs';
import {applyMindmapOp, createMindmapState} from '../mindmap/model.mjs';
import {applyNotesOp, createNotesState} from '../notes/model.mjs';
import {applyPulseOp, createPulseState} from '../pulse/model.mjs';
import {applyCalendarDelta, createCalendarCache} from '../source/connectors/calendarConnector.mjs';
import {syncEntraDelta} from '../source/connectors/entraConnector.mjs';
import {applyOp as applyBoardOp, createBoardState} from '../whiteboard/model.mjs';
import {applyArkOp, createArkState} from './model.mjs';

/** @typedef {import('../types/ark.d.mts').ArkDoc} ArkDoc */
/** @typedef {import('../types/suite.d.mts').DemoBundleSpec} DemoBundleSpec */

const DEMO_ADMIN = Object.freeze({id: 'demo:facilitator', name: 'Facilitator (Demo)', role: 'admin'});
const DEMO_MEMBER = Object.freeze({id: 'u:anna', name: 'Anna Berg', role: 'member'});

function applyArkOps(doc, ops) {
 let cur = doc;
 for (const op of ops) cur = applyArkOp(cur, op, DEMO_ADMIN);
 return cur;
}

/** Bygger demo 4: Board <-> Ark Live 1:1 Sprint & Budget. @returns {DemoBundleSpec} */
export function buildBoardArkSprintDemo() {
 let board = createBoardState({id: 'demo_board_sprint', title: '📋 Sprint & Budget (Live Board)'});
 const bOps = [
  {type: 'section.create', id: 'sec_design', title: 'Design & UX', x: 40, y: 40, w: 460, h: 380, budgetLimit: 40000},
  {type: 'section.create', id: 'sec_platform', title: 'Plattform & API', x: 540, y: 40, w: 460, h: 380, budgetLimit: 50000},
  {
   type: 'note.create',
   id: 'n_ds',
   kind: 'ticket',
   title: 'Komponentbibliotek',
   text: 'Designsystem & tokens',
   budget: 24000,
   x: 70,
   y: 110,
   meta: {
    icon: '🎨',
    likes: ['u:ada', 'u:anna'],
    votes: {'u:ada': 3, 'u:anna': 2},
    reactions: {'🔥': ['u:ada']},
    comments: [{id: 'cm_demo_1', by: 'u:anna', byName: 'Anna', text: 'Redo för granskning', at: 1765000000000, visibility: 'all'}]
   }
  },
  {
   type: 'note.create',
   id: 'n_proto',
   kind: 'ticket',
   title: 'Interaktiv prototyp',
   text: 'Användartest flöde',
   budget: 22000,
   x: 270,
   y: 110,
   meta: {icon: '✨', likes: ['u:ada'], votes: {'u:ada': 2}, reactions: {'👍': ['u:anna']}}
  },
  {
   type: 'note.create',
   id: 'n_api',
   kind: 'ticket',
   title: 'Realtids-API',
   text: 'WebSocket & synk',
   budget: 35000,
   x: 570,
   y: 110,
   meta: {icon: '⚡', likes: ['u:roger'], votes: {'u:roger': 3}}
  }
 ];
 for (const op of bOps) board = applyBoardOp(board, op, DEMO_ADMIN).state;
 board = applyBoardOp(board, {type: 'note.claim', id: 'n_ds'}, DEMO_ADMIN).state;

 let ark = createArkState({id: 'demo_ark_sprint', title: '📋 Board ↔ Ark Live 1:1'});
 const binding = createLiveProjectionBinding({boardId: board.id, arkId: ark.id, sheetId: 'sheet_1'});
 const proj = projectBoardToArk(board, ark, binding, {sourceOpId: 'demo_board_init'});
 ark = applyArkOps(proj.arkDoc, [
  {type: 'col:update', sheetId: 'sheet_1', col: 5, patch: {width: 210}},
  {type: 'col:update', sheetId: 'sheet_1', col: 6, patch: {width: 170}},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G1', raw: 'Board-snitt'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G2', raw: '=BOARD(Board@demo_board_sprint; "Design & UX"; "summa:budget")'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G3', raw: '=BOARD(Board@demo_board_sprint; "Design & UX"; "röster")'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G4', raw: '=BOARD(Board@demo_board_sprint; "Design & UX"; "gillar")'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G5', raw: '=RÖSTER(A3)'}
 ]);
 ark.sheets.sheet_1.projectionBindings = [proj.binding];
 Object.assign(ark, {isDemo: true});
 Object.assign(board, {isDemo: true});

 return {
  id: 'board-ark-sprint',
  title: 'Board ↔ Ark Live 1:1 Sprint & Budget',
  subtitle: 'Sektioner, budgettak ("Över gräns"), lappar & itemMeta synkade 1:1',
  description:
   'Förkopplat Board+Ark liveProjection-paket där Design & UX överskrider sitt budgettak ("Över gräns") och itemMeta (emojis, kommentarer, likes, röster) speglas live.',
  category: 'Tvärsvit Live-synk',
  icon: '📋',
  primaryTool: 'whiteboard',
  tools: ['whiteboard', 'ark'],
  seed: 'demo_board_ark_sprint_v1',
  tags: ['board', 'ark', 'liveprojection', 'itemmeta', 'budget'],
  docs: {ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark)), whiteboard: board},
  projections: [proj.binding],
  steps: [
   {
    id: 'vote-note',
    title: 'Rösta på "Realtids-API" (+4 röster)',
    detail: 'Skickar meta:setVote till Board-lappen och uppdaterar Ark-projektionen och =RÖSTER direkt.',
    tool: 'whiteboard',
    op: {type: 'meta:setVote', targetId: 'n_api', value: 4}
   },
   {
    id: 'add-platform-note',
    title: 'Lägg till säkerhetsgranskning (20 000 kr) i Plattform',
    detail: 'Ny lapp i Plattform & API tar sektionens summa från 35 000 till 55 000 kr och triggar "Över gräns" mot budgettaket 50 000 kr.',
    tool: 'whiteboard',
    op: {
     type: 'note.create',
     id: 'n_sec',
     kind: 'ticket',
     title: 'Säkerhetsgranskning',
     text: 'Zero-Leak audit',
     budget: 20000,
     x: 760,
     y: 110,
     sectionId: 'sec_platform'
    }
   }
  ]
 };
}

/** Bygger demo 5: Pulse -> Ark -> Deck Storskärms-sim. @returns {DemoBundleSpec} */
export function buildPulseArkDeckStageDemo() {
 let pulse = createPulseState({
  id: 'demo_pulse_stage',
  title: 'Prispuls (Live Publik)',
  prompt: 'Vilket månadspris känns rimligt (kr)?',
  kind: 'scale'
 });
 pulse.questions.q_1.min = 100;
 pulse.questions.q_1.max = 600;
 const sampleResponses = [
  ['u1', 240],
  ['u2', 290],
  ['u3', 320],
  ['u4', 350],
  ['u5', 390],
  ['u6', 420]
 ];
 for (const [uid, val] of sampleResponses) {
  const actorId = String(uid);
  pulse = applyPulseOp(pulse, {type: 'response.submit', questionId: 'q_1', value: val}, {id: actorId, name: actorId, role: 'member'}).state;
 }
 pulse.facilitate = {enabled: true, showVotes: true, showHidden: true, anonymous: true, locked: false};
 pulse.isDemo = true;

 let ark = createArkState({id: 'demo_ark_pulse_stage', title: '📊 Prismodell & Publikpuls'});
 const sid = ark.activeSheetId;
 ark = applyArkOps(ark, [
  {type: 'col:update', sheetId: sid, col: 0, patch: {title: 'Mått', width: 220}},
  {type: 'col:update', sheetId: sid, col: 1, patch: {title: 'Live-källa / Formel', width: 240}},
  {type: 'col:update', sheetId: sid, col: 2, patch: {title: 'P10', type: 'currency', currency: 'SEK', decimals: 0, width: 130}},
  {type: 'col:update', sheetId: sid, col: 3, patch: {title: 'P50', type: 'currency', currency: 'SEK', decimals: 0, width: 130}},
  {type: 'col:update', sheetId: sid, col: 4, patch: {title: 'P90', type: 'currency', currency: 'SEK', decimals: 0, width: 130}},
  {
   type: 'cell:batch',
   sheetId: sid,
   changes: [
    {key: 'A1', raw: 'Mått', bold: true},
    {key: 'B1', raw: 'Värde / Formel', bold: true},
    {key: 'C1', raw: 'P10', bold: true},
    {key: 'D1', raw: 'P50', bold: true},
    {key: 'E1', raw: 'P90', bold: true},
    {key: 'A2', raw: 'Antal betalande team'},
    {key: 'B2', raw: '120'},
    {key: 'A3', raw: 'Prisvilja från Pulse'},
    {key: 'B3', raw: '=PULS(Pulse@demo_pulse_stage; "Vilket månadspris känns rimligt (kr)?"; "fördelning")'},
    {key: 'C3', raw: '=P10(B3)'},
    {key: 'D3', raw: '=P50(B3)'},
    {key: 'E3', raw: '=P90(B3)'},
    {key: 'A4', raw: 'Beräknad MRR', bold: true},
    {key: 'B4', raw: '=B2*B3', bold: true, kpi: true, kpiLabel: 'Beräknad MRR'},
    {key: 'C4', raw: '=P10(B4)'},
    {key: 'D4', raw: '=P50(B4)'},
    {key: 'E4', raw: '=P90(B4)'},
    {key: 'A5', raw: 'Antal röster i Pulse'},
    {key: 'B5', raw: '=PULS(Pulse@demo_pulse_stage; "Vilket månadspris känns rimligt (kr)?"; "antal")'},
    {key: 'A6', raw: 'Marknadsscenario (A | B)'},
    {key: 'B6', raw: '100% | 125%'},
    {key: 'A7', raw: 'Riktpris (Deck-reglage)'},
    {key: 'B7', raw: '335'},
    {key: 'A8', raw: 'Deck Sandlåde-MRR', bold: true},
    {key: 'B8', raw: '=B2*B7', bold: true, kpi: true, kpiLabel: 'Deck Sandlåde-MRR'}
   ]
  },
  {
   type: 'widget:upsert',
   sheetId: sid,
   id: 'w_team_slider',
   kind: 'slider',
   title: 'Antal betalande team',
   cellKey: 'B2',
   min: 50,
   max: 300,
   step: 10,
   visibility: 'public-approved'
  },
  {type: 'widget:upsert', sheetId: sid, id: 'w_mrr_kpi', kind: 'kpi', title: 'Deck Sandlåde-MRR', cellKey: 'B8', visibility: 'public-approved'}
 ]);
 ark.isDemo = true;

 let deck = createDeckState({id: 'demo_deck_stage', title: '📊 Storskärms-sim (Pulse → Ark → Deck)'});
 const liveSlide = makeSlide(
  {
   id: 'slide_pulse_live',
   layout: 'embed',
   title: 'Live Priskalkyl från Publiken',
   subtitle: 'Publiksvar matar Monte Carlo & reglage i realtid',
   embedTool: 'ark',
   embedRoomId: ark.id,
   transition: 'zoom'
  },
  'slide_pulse_live'
 );
 deck = applyDeckOp(deck, {type: 'slide.add', slide: liveSlide}, DEMO_ADMIN).state;
 Object.assign(deck, {isDemo: true});

 const liveStage = {
  status: 'open',
  joinCode: 'DEMO99',
  mobileView: 'pulse-vote',
  active: {nodeId: 'n_stage_pulse', interactionMode: 'collaborate', transition: 'zoom'},
  activeNode: {id: 'n_stage_pulse', title: 'Prispuls (Live Publik)', appType: 'pulse'},
  facilitate: {
   enabled: true,
   activePhaseId: 'vote',
   phaseIndex: 0,
   phases: [
    {id: 'vote', label: 'Publikröstning', interactionMode: 'collaborate', mobileView: 'pulse-vote', lockEditing: false, showVotes: false},
    {id: 'reveal', label: 'Låst resultat på storskärm', interactionMode: 'present', mobileView: 'locked-results', lockEditing: true, showVotes: true}
   ]
  }
 };

 return {
  id: 'pulse-ark-deck-stage',
  title: 'Pulse → Ark → Deck Storskärms-sim',
  subtitle: 'Publiksvar → =PULS(..., "fördelning") Monte Carlo + Deck Sliders + QR Mobilmorfning',
  description:
   'Simulerar en hel livesändning: publiken röstar i Pulse, =PULS matar empirisk Monte Carlo i Ark, Deck visar live-reglage och liveStage morfar deltagarmobilen.',
  category: 'Live-publik & Storskärm',
  icon: '📊',
  primaryTool: 'pulse',
  tools: ['pulse', 'ark', 'deck'],
  seed: 'demo_pulse_ark_deck_v1',
  tags: ['pulse', 'ark', 'deck', 'montecarlo', 'livestage', 'qr'],
  docs: {pulse, ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark)), deck, liveStage},
  steps: [
   {
    id: 'stream-pulse-votes',
    title: 'Strömma in 2 höga publiksvar (540 kr, 580 kr)',
    detail: 'Skickar nya Pulse-röster och räknar om P50/P90 MRR i Ark automatiskt.',
    tool: 'pulse',
    op: {type: 'response.submit', questionId: 'q_1', value: 560}
   },
   {
    id: 'adjust-deck-slider',
    title: 'Dra Deck Live Slider: Antal team till 180',
    detail: 'Ändrar B2 i Arks sandlåda från 120 till 180 team så MRR-prognosen skalar upp.',
    tool: 'ark',
    op: {type: 'cell:set', sheetId: sid, key: 'B2', raw: '180'}
   },
   {
    id: 'morph-mobile-stage',
    title: 'Växla liveStage till "Låst resultat" (QR Mobilmorfning)',
    detail: 'Ställer om liveStage-fasen till låst presentationsläge så deltagarmobilen morfar till locked-results.',
    tool: 'deck',
    op: {type: 'demo:stagePhase', phaseId: 'reveal'}
   }
  ]
 };
}

/** Bygger demo 6: Mindmap-träd + Kalenderkapacitet & Notes Levande Prosa. @returns {DemoBundleSpec} */
export function buildMindmapCalendarProseDemo() {
 let mm = createMindmapState({id: 'demo_mm_roadmap', title: '🌳 Produktplan Q1', rootLabel: 'Produktplan Q1'});
 for (const op of [
  {type: 'node.add', id: 'n_design', parentId: 'root', text: 'Design'},
  {type: 'node.add', id: 'n_ui', parentId: 'n_design', text: 'UI-komponenter', value: 18000},
  {type: 'node.add', id: 'n_ux', parentId: 'n_design', text: 'Användartest', value: 12000},
  {type: 'node.add', id: 'n_tech', parentId: 'root', text: 'Teknik'},
  {type: 'node.add', id: 'n_api', parentId: 'n_tech', text: 'API & Synk', value: 25000},
  {type: 'node.add', id: 'n_qa', parentId: 'n_tech', text: 'Kvalitetssäkring', value: 15000}
 ]) {
  mm = applyMindmapOp(mm, op, DEMO_ADMIN).state;
 }
 mm.isDemo = true;

 const entra = syncEntraDelta(null, {
  value: [
   {id: 'u-karin', displayName: 'Karin Lind', mail: 'karin@emergens.se', jobTitle: 'KC Malmö', department: 'Produkt', officeLocation: 'Malmö', roles: ['KC']},
   {
    id: 'u-roger',
    displayName: 'Roger Svensson',
    mail: 'roger@emergens.se',
    jobTitle: 'Arkitekt',
    department: 'Platform',
    officeLocation: 'Malmö',
    managerEmail: 'karin@emergens.se'
   },
   {
    id: 'u-anna',
    displayName: 'Anna Berg',
    mail: 'anna@emergens.se',
    jobTitle: 'UX Lead',
    department: 'Platform',
    officeLocation: 'Malmö',
    managerEmail: 'karin@emergens.se'
   }
  ]
 }).state;

 const rogerCache = createCalendarCache({ownerPrincipalId: 'u:roger'});
 applyCalendarDelta(rogerCache, {
  value: [
   {id: 'ev_r1', iCalUId: 'ev_r1', subject: 'Arkitekturgenomgång', startsAt: '2026-12-09T09:00:00Z', endsAt: '2026-12-09T12:00:00Z', sensitivity: 'normal'},
   {id: 'ev_r2', iCalUId: 'ev_r2', subject: 'Sprintplanering', startsAt: '2026-12-10T13:00:00Z', endsAt: '2026-12-10T16:00:00Z', sensitivity: 'normal'}
  ]
 });
 const annaCache = createCalendarCache({ownerPrincipalId: 'u:anna'});
 applyCalendarDelta(annaCache, {
  value: [{id: 'ev_a1', iCalUId: 'ev_a1', subject: 'Designkritik', startsAt: '2026-12-09T13:00:00Z', endsAt: '2026-12-09T15:00:00Z', sensitivity: 'normal'}]
 });
 const calendarCaches = {'u:roger': rogerCache, 'u:anna': annaCache};

 let notes = createNotesState({id: 'demo_notes_pm', title: '📝 Levande Besluts-PM', viewMode: 'notebook'});
 notes = applyNotesOp(
  notes,
  {
   type: 'page:add',
   id: 'page_pm',
   sectionId: 'sec_inbox',
   title: 'Kapacitet & Budget-PM',
   blocks: [
    {id: 'blk_pm_1', kind: 'heading', level: 1, text: 'Leveransbeslut Q1'},
    {
     id: 'blk_pm_2',
     kind: 'paragraph',
     text: 'Vi budgeterar UI till {{slider:Ark@demo_ark_mm!D4|5000..40000|1000|UI-budget}} kr vilket ger total projektbudget {{Ark@demo_ark_mm!D2}} kr.'
    },
    {
     id: 'blk_pm_3',
     kind: 'checklist',
     items: [
      {id: 'chk_pm_1', text: 'Kalenderkapacitet avstämd med teamet', done: true, owner: 'Roger', deadline: ''},
      {id: 'chk_pm_2', text: 'Skicka budgetförslag till Ark', done: false, owner: 'Anna', deadline: ''}
     ]
    }
   ]
  },
  DEMO_ADMIN
 );
 notes.activePageId = 'page_pm';
 Object.assign(notes, {isDemo: true});

 let ark = createArkState({id: 'demo_ark_mm', title: '🌳 Mindmap-rollup & Kalenderkapacitet'});
 const mmBinding = createMindmapArkBinding({mindmapId: mm.id, arkId: ark.id, sheetId: 'sheet_1'});
 const mmProj = projectMindmapToArk(mm, ark, mmBinding, {sourceOpId: 'demo_mm_init'});
 ark = applyArkOps(mmProj.arkDoc, [
  {type: 'col:update', sheetId: 'sheet_1', col: 0, patch: {width: 220}},
  {type: 'col:update', sheetId: 'sheet_1', col: 5, patch: {width: 220}},
  {type: 'col:update', sheetId: 'sheet_1', col: 6, patch: {width: 140}},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'F1', raw: 'Kapacitetsmått', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G1', raw: 'Värde', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'F2', raw: 'Mötestid Roger (vecka)'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G2', raw: '=MÖTESTID(@Roger; "vecka")'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'F3', raw: 'Tillgänglig tid Roger (vecka)'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G3', raw: '=TILLGÄNGLIG(@Roger; "vecka")'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'F4', raw: 'Teamstorlek Platform'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G4', raw: '=TEAMSTORLEK(@Roger.team)'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'F5', raw: 'Klara punkter i Notes-PM'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'G5', raw: '=KLARA("Notes@demo_notes_pm")'}
 ]);
 ark.sheets.sheet_1.projectionBindings = [mmProj.binding];
 Object.assign(ark, {isDemo: true});

 return {
  id: 'mindmap-calendar-prose',
  title: 'Mindmap-träd + Kalenderkapacitet & Notes Levande Prosa',
  subtitle: '=SUMMA(barn) · =MÖTESTID · =TILLGÄNGLIG · =TEAMSTORLEK · Notes → proposal:create',
  description:
   'Visar hur Mindmap automatiskt rullar upp till =SUMMA(barn) i Ark, ihop med deterministisk Outlook/Entra-kapacitet och dragbar sandlåda i Notes som skickar Ark-förslag.',
  category: 'Tankekarta, Kalender & Prosa',
  icon: '🌳',
  primaryTool: 'mindmap',
  tools: ['mindmap', 'ark', 'notes'],
  seed: 'demo_mindmap_cal_prose_v1',
  tags: ['mindmap', 'kalender', 'entra', 'notes', 'living-prose', 'proposal'],
  docs: {
   mindmap: mm,
   ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark)),
   notes,
   entra,
   calendarCaches,
   evalContext: {
    now: '2026-12-09T10:00:00Z',
    actor: {...DEMO_MEMBER, id: 'u:roger', via: 'ticket'},
    viewerPrincipalId: 'u:roger',
    isSharedOfficeCalendar: true,
    sharedAllowedPrincipalIds: ['u:roger', 'u:anna', 'u:karin']
   }
  },
  projections: [mmProj.binding],
  steps: [
   {
    id: 'update-mindmap-node',
    title: 'Uppdatera Mindmap-noden "Användartest" till 20 000 kr',
    detail: 'Synkar automatiskt via mindmapArkBridge till Ark och räknar om både Design-grenen och rotens =SUMMA(barn).',
    tool: 'mindmap',
    op: {type: 'node.update', id: 'n_ux', value: 20000}
   },
   {
    id: 'notes-sandbox-proposal',
    title: 'Skapa Ark-förslag (proposal:create) från Notes-sandlådan',
    detail: 'Simulerar att användaren drar UI-budgeten till 24 000 kr i Notes Levande Prosa och klickar "Skicka som Ark-förslag".',
    tool: 'ark',
    op: {
     type: 'proposal:create',
     id: 'prop_demo_notes',
     title: 'Notes-sandlåda: UI-budget 24 000 kr',
     source: 'sandbox',
     ops: [{type: 'cell:set', sheetId: 'sheet_1', key: 'D4', raw: '24000'}]
    }
   }
  ]
 };
}
