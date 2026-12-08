// Isolerade offline-deterministiska Concept Living Workspace-demos 7 & 8 (T-1802, < 500 rader):
// 7. Consid 10 Friskvårdsaktiviteter 2026 (Mål-DSL, {{checka-in}}, {{betyg}}, {{mål}}, {{trafikljus}}, trippel närvaro & anonym Bevisrapport)
// 8. Post-File Vardag (4 Concept Hub-flikar, Gällande vs Löst utkast, {{beslut}}, {{todo}}, {{räknare}}, {{hjul}} & "Dela skärm tryggt")
// Ren ESM utan DOM-beroenden eller importer till protocol/graph.mjs.

import {createAction, createActionStore} from '../core/actions.mjs';
import {createAttendanceStore, ingestOutlookRsvpAttendance, ingestPulseCheckinsToAttendance, recordManualAttendance} from '../core/attendance.mjs';
import {createCadenceStore, generateCadenceOccurrences, registerCadenceSpec} from '../core/cadence.mjs';
import {createUnboundDraft, promoteToActive} from '../core/conceptLifecycle.mjs';
import {createDecisionStore} from '../core/decisions.mjs';
import {addNode, createNodeGraph} from '../core/node.mjs';
import {applyNotesOp, createNotesState} from '../notes/model.mjs';
import {applyPulseOp, createPulseState} from '../pulse/model.mjs';
import {applyCalendarHistoryBatch, createCalendarCache} from '../source/connectors/calendarConnector.mjs';
import {applyMailDeltaToSourceState} from '../source/connectors/mailConnector.mjs';
import {applySourceOp, createSourceState} from '../source/model.mjs';
import {
 parseCheckinToken,
 parseCounterToken,
 parseDecisionToken,
 parseRagToken,
 parseRatingToken,
 parseTodoToken,
 parseWheelToken
} from '../suite/liveWidgets.mjs';
import {
 DEMO_ADMIN,
 DEMO_COLLEAGUE,
 EMAIL_MAP,
 applyWorkspaceDemoOp,
 buildArkSheetDoc,
 exportDemoGoalProof,
 getWorkspaceDemoEvalOptions,
 makeCalEv,
 projectDemoConceptHub,
 setupConsidEnv
} from './demoWorkspaceRuntime.mjs';

export {applyWorkspaceDemoOp, exportDemoGoalProof, getWorkspaceDemoEvalOptions, projectDemoConceptHub};

/** @typedef {import('../types/ark.d.mts').ArkDoc} ArkDoc */
/** @typedef {import('../types/suite.d.mts').DemoBundleSpec} DemoBundleSpec */

const FW_GOAL = '#Friskvård 2026 @kontoret | mål 10 aktiviteter';
const FW_FILTER = '#Friskvård 2026 @kontoret';

/** Bygger demo 7: Consid 10 Friskvårdsaktiviteter 2026. @returns {DemoBundleSpec} */
export function buildConsidFriskvardDemo() {
 const {directory, entra, entraPeople} = setupConsidEnv();
 const attStore = createAttendanceStore();

 let src = createSourceState({id: 'demo_src_friskvard', title: 'Signaler · Friskvård 2026'});
 for (const [id, title, iso, tag] of [
  ['src_fw_1', 'Vinterpadel Karlstad', '2026-02-12T16:00:00Z', 'padel'],
  ['src_fw_2', 'Lunchyoga på kontoret', '2026-03-18T11:30:00Z', 'yoga'],
  ['src_fw_3', 'Vårlöpning Klarälven', '2026-04-22T16:30:00Z', 'löpning']
 ]) {
  const ts = Date.parse(iso);
  const obj = {
   id,
   kind: 'event',
   title,
   summary: 'Kontorsaktivitet friskvård',
   tags: ['friskvård', tag],
   visibility: 'org',
   visibilityPartition: 'office',
   status: 'approved',
   occurredAt: ts,
   boundConceptId: 'c_friskvard_2026',
   fields: {iCalUId: `i${id}`, location: 'Karlstad'}
  };
  src = applySourceOp(src, {type: 'source.upsert', id, object: obj}, DEMO_ADMIN, ts).state;
 }
 src.isDemo = true;

 const calCache = createCalendarCache({ownerPrincipalId: 'u:anna', isOfficeCalendar: true});
 const calEvents = [
  makeCalEv(
   'cal_fw_4',
   'Sommarbrännboll & Grill',
   '2026-06-11',
   [
    ['bo', 'accepted'],
    ['carla', 'declined']
   ],
   {boundConceptId: 'c_friskvard_2026'}
  ),
  makeCalEv(
   'cal_fw_5',
   'Kajaktur i Skärgården',
   '2026-08-20',
   [
    ['bo', 'accepted'],
    ['david', 'accepted']
   ],
   {boundConceptId: 'c_friskvard_2026'}
  ),
  makeCalEv('cal_fw_6', 'Höstvandring Mariebergsskogen', '2026-09-24', [['bo', 'accepted']], {boundConceptId: 'c_friskvard_2026'}),
  makeCalEv('cal_fw_7', 'Oktoberpadel · Höstpass', '2026-10-15', [['carla', 'accepted']], {boundConceptId: 'c_friskvard_2026'}),
  makeCalEv('cal_fw_priv', 'PRIVAT_REHAB_8831', '2026-10-20', [['anna', 'accepted']], {sensitivity: 'private'})
 ];
 applyCalendarHistoryBatch(calCache, {value: calEvents}, {entraPeople, isOfficeCalendar: true});
 for (const ev of calEvents) ingestOutlookRsvpAttendance(attStore, calCache.eventsById.get(ev.id), {entraState: entra});

 let pulse = createPulseState({
  id: 'demo_pulse_friskvard',
  title: 'Friskvård Padel & Event · QR-incheckning',
  kind: 'checkin',
  eventId: 'cal_fw_4',
  boundConceptId: 'c_friskvard_2026'
 });
 pulse = applyPulseOp(pulse, {type: 'checkin.submit', method: 'qr', rating: 5, email: 'anna@consid.se'}, DEMO_ADMIN, 1781193600000).state;
 pulse = applyPulseOp(pulse, {type: 'checkin.rate', rating: 4, autoCheckin: true, method: 'qr'}, DEMO_COLLEAGUE, 1781193700000).state;
 pulse.isDemo = true;
 ingestPulseCheckinsToAttendance(attStore, pulse, {entraState: entra});
 recordManualAttendance(
  attStore,
  'cal_fw_4',
  {principalId: 'u:carla', email: 'carla@consid.se', name: 'Carla Cron', handle: '@carla'},
  {status: 'present', by: 'u:anna', rating: 5}
 );
 recordManualAttendance(
  attStore,
  'cal_fw_5',
  {principalId: 'u:david', email: 'david@consid.se', name: 'David Ek'},
  {status: 'absent', by: 'u:anna', note: 'VAB'}
 );

 const [chkTok, ratTok, ragTok] = [
  '{{checka-in:Friskvård Padel#demo_fw_chk}}',
  '{{betyg:Friskvård; 1..5#demo_fw_rat}}',
  '{{trafikljus:Måltempo; 2#demo_fw_rag}}'
 ];
 const chkId = parseCheckinToken(chkTok, {scopeId: 'sheet_1:B5'}).id;
 const ratId = parseRatingToken(ratTok, {scopeId: 'sheet_1:B6'}).id;
 const ragId = parseRagToken(ragTok, {scopeId: 'sheet_1:B7'}).id;

 const ark = buildArkSheetDoc(
  'demo_ark_friskvard',
  '🏃 Consid 10 Friskvårdsaktiviteter 2026',
  [
   ['Mått / Widget', 210],
   ['Live-värde / Formel', 280],
   ['Detalj / Impuls', 240]
  ],
  [
   ['Mått / Widget', 'Live-värde / Formel', 'Detalj / Impuls'],
   ['Målbricka (Widget)', `{{mål:${FW_GOAL}}}`, `=LINS("${FW_GOAL}"; "sammanfattning")`],
   [
    'Genomförda aktiviteter',
    `=HÄNDELSER("${FW_FILTER}"; "antal")`,
    `=HÄNDELSER("${FW_FILTER}"; "senaste")`,
    {bold: true, kpi: true, kpiLabel: 'Friskvårdsaktiviteter'}
   ],
   ['Unika deltagare', `=DELTAGARE("${FW_FILTER}"; "unika")`, `=DELTAGARE("${FW_FILTER}"; "totala")`, {bold: true, kpi: true, kpiLabel: 'Unika deltagare'}],
   ['På plats QR-incheckning', chkTok, '=TONUMBER(B5)'],
   ['Publikbetyg (1..5)', ratTok, '=TONUMBER(B6)'],
   ['Måltempo (Trafikljus)', ragTok, '=OM(B3>=10; "Mål 10/10 nått!"; "Kvar till mål: " & (10-B3))'],
   ['Målprocent (%)', `=LINS("${FW_GOAL}"; "procent")`, `=HÄNDELSER("${FW_FILTER}"; "lista")`]
  ],
  {
   [chkId]: {kind: 'checkin', id: chkId, title: 'Friskvård Padel', checkins: {...pulse.checkins}},
   [ratId]: {kind: 'rating', id: ratId, label: 'Friskvård', min: 1, max: 5, ratings: {...pulse.ratings, 'u:carla': 5}},
   [ragId]: {kind: 'rag', id: ragId, level: 2, state: 'Gul', label: 'Måltempo'}
  }
 );

 return {
  id: 'consid-friskvard-2026',
  title: 'Consid 10 Friskvårdsaktiviteter 2026',
  subtitle: '#Friskvård 2026 @kontoret | mål 10 · trippel närvaro · =HÄNDELSER · =DELTAGARE · Bevisrapport',
  description:
   'Offline-deterministiskt paket för kontorets 10 friskvårdsaktiviteter med {{checka-in}}, {{betyg}}, {{mål}}, {{trafikljus}}, trippel närvaro (Outlook OSA + QR + manuell) och anonymiserad Bevisrapport.',
  category: 'Mål & Närvaro',
  icon: '🏃',
  primaryTool: 'ark',
  tools: ['ark', 'pulse', 'source'],
  seed: 'demo_consid_friskvard_2026_v1',
  tags: ['friskvård', 'mål', 'närvaro', 'qr', 'bevisrapport', 'widgets'],
  docs: {
   ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark)),
   pulse,
   source: src,
   directory,
   entra,
   attendanceStore: attStore,
   calendarCaches: {'u:anna': calCache},
   widgetIds: {checkinId: chkId, ratingId: ratId, ragId},
   goalProofExport: null,
   evalContext: {
    now: '2026-11-15T10:00:00Z',
    actor: DEMO_COLLEAGUE,
    viewerPrincipalId: DEMO_COLLEAGUE.id,
    entraPeople,
    isSharedOfficeCalendar: true,
    sharedAllowedPrincipalIds: ['u:anna', 'u:bo', 'u:carla', 'u:david', 'u:lisa_hr']
   }
  },
  steps: [
   {
    id: 'pulse-qr-checkin',
    title: 'Lisa HR checkar in via QR-kod + betyg 5',
    detail: 'Uppdaterar Pulse, attendanceStore, =DELTAGARE och {{checka-in}}.',
    tool: 'ark',
    op: {type: 'demo:ws:qrCheckin', actorId: 'u:lisa_hr', name: 'Lisa HR', email: 'lisa@consid.se', rating: 5}
   },
   {
    id: 'reach-10-activities',
    title: 'Lägg till 3 pass + manuell bekräftelse (7 → 10)',
    detail: 'Målet når 10 / 10 (100 %) och {{trafikljus}} blir Grön.',
    tool: 'ark',
    op: {type: 'demo:ws:reachFriskvardGoal'}
   },
   {
    id: 'export-anonymized-proof',
    title: 'Exportera 1-klicks anonymiserad Bevisrapport',
    detail: 'Skapar anonymized_aggregate via goalProofExport med 0 bytes PII.',
    tool: 'ark',
    op: {type: 'demo:ws:exportGoalProof', mode: 'anonymized_aggregate'}
   }
  ]
 };
}

/** Bygger demo 8: Post-File Vardag: Koncept, Mejl & Beslut. @returns {DemoBundleSpec} */
export function buildPostFileVardagDemo() {
 const {directory, entra, entraPeople} = setupConsidEnv();
 const nowMs = Date.parse('2026-12-09T10:00:00Z');
 const graph = createNodeGraph();
 const officeSec = {denyMode: 'invisible', rules: [{principalId: 'team:office', effect: 'ALLOW', actions: ['READ', 'WRITE', 'PRESENT']}]};
 addNode(
  graph,
  {id: 'series_mm', kind: 'concept_series', title: 'Månadsmöte Karlstad', tags: ['månadsmöte', 'kontoret'], security: officeSec},
  {actorId: 'u:anna', now: nowMs}
 );
 addNode(
  graph,
  {
   id: 'mm_nov',
   kind: 'concept_instance',
   parentId: 'series_mm',
   title: 'Månadsmöte November',
   tags: ['månadsmöte'],
   properties: {occurredAt: nowMs - 30 * 86400_000}
  },
  {actorId: 'u:anna', now: nowMs - 30 * 86400_000}
 );
 promoteToActive(graph, 'mm_nov', {actorId: 'u:anna', now: nowMs - 30 * 86400_000, opId: 'op_nov', conceptSeriesId: 'series_mm'});
 addNode(
  graph,
  {
   id: 'mm_dec',
   kind: 'concept_instance',
   parentId: 'series_mm',
   title: 'Månadsmöte December',
   tags: ['månadsmöte', 'beslut'],
   properties: {occurredAt: nowMs}
  },
  {actorId: 'u:anna', now: nowMs}
 );
 promoteToActive(graph, 'mm_dec', {actorId: 'u:anna', now: nowMs, opId: 'op_dec', conceptSeriesId: 'series_mm'});
 createUnboundDraft(graph, {
  id: 'draft_loose_1',
  appType: 'notes',
  title: 'Snabbskiss inför kundoffert Q1',
  tags: ['utkast', 'kund'],
  security: officeSec,
  actorId: 'u:anna',
  now: nowMs
 });
 addNode(
  graph,
  {
   id: 'priv_hr_node',
   kind: 'facet',
   appType: 'notes',
   title: 'PRIVAT_LÖNEREVISION_7744',
   tags: ['privat'],
   properties: {visibilityPartition: 'private', ownerPrincipalId: 'u:anna', occurredAt: nowMs},
   security: {denyMode: 'invisible', rules: [{principalId: 'u:anna', effect: 'ALLOW', actions: ['READ', 'WRITE']}]}
  },
  {actorId: 'u:anna', now: nowMs}
 );

 let src = createSourceState({id: 'demo_src_postfile', title: 'Mejl & Historik'});
 src = applyMailDeltaToSourceState(
  src,
  {
   value: [
    {
     id: 'gm_pf_office',
     subject: 'Kundoffert Q1 redo för beslut',
     from: {emailAddress: EMAIL_MAP.anna},
     body: {contentType: 'text', content: 'Underlag klart för beslut i Månadsmöte December.'},
     categories: ['beslut', 'kund'],
     sensitivity: 'normal',
     visibilityPartition: 'office',
     receivedDateTime: '2026-12-09T08:30:00Z'
    },
    {
     id: 'gm_pf_shared',
     subject: 'Inbjudan Kontors-AW fredag',
     from: {emailAddress: {name: 'Event', address: 'event@consid.se'}},
     body: {contentType: 'text', content: 'Öppen för hela kontoret och gäster.'},
     categories: ['event'],
     visibilityPartition: 'shared',
     visibility: 'public-approved',
     status: 'approved',
     receivedDateTime: '2026-12-09T09:00:00Z'
    },
    {
     id: 'gm_pf_priv',
     subject: 'PRIVAT_HÄLSOBESKED_9922',
     from: {emailAddress: {name: 'Vårdcentralen', address: 'lakare@region.se'}},
     body: {contentType: 'text', content: 'Privat journalanteckning 19880202-5678.'},
     categories: ['hälsa'],
     sensitivity: 'private',
     visibilityPartition: 'private',
     receivedDateTime: '2026-12-09T09:15:00Z'
    }
   ]
  },
  DEMO_ADMIN,
  {ownerPrincipalId: 'u:anna', entraPeople}
 ).state;
 src.isDemo = true;

 const calCache = createCalendarCache({ownerPrincipalId: 'u:anna', isOfficeCalendar: true});
 applyCalendarHistoryBatch(
  calCache,
  {
   value: [
    makeCalEv('cal_pf_mm', 'Månadsmöte December', '2026-12-09', [['bo', 'accepted']], {categories: ['månadsmöte'], boundConceptId: 'mm_dec'}),
    makeCalEv('cal_pf_priv', 'PRIVAT_LÄKARE_5511', '2026-12-09', [['anna', 'accepted']], {categories: ['hälsa'], sensitivity: 'private'})
   ]
  },
  {entraPeople, isOfficeCalendar: true}
 );

 const actionStore = createActionStore();
 createAction(actionStore, {
  id: 'act_pf_1',
  sourceNodeId: 'mm_dec',
  conceptNodeId: 'mm_dec',
  ownerPrincipalId: 'u:anna',
  title: 'Följ upp kundoffert Q1',
  assignees: ['u:anna', 'u:bo'],
  dueAt: '2026-12-09',
  weight: 5,
  status: 'open'
 });
 const cadenceStore = createCadenceStore();
 registerCadenceSpec(cadenceStore, {
  id: 'cad_pf_mm',
  title: 'Månadsmöte Karlstad',
  kind: 'meeting_ritual',
  frequency: 'monthly',
  sourceNodeId: 'mm_dec',
  conceptNodeId: 'mm_dec',
  ownerPrincipalId: 'u:anna',
  assignees: ['u:anna'],
  ritual: {preMeetingDays: 1, postMeetingDays: 1}
 });
 generateCadenceOccurrences(cadenceStore, {now: nowMs, actionStore});
 const decisionStore = createDecisionStore([
  {id: 'dec_pf_1', title: 'Vi kör alternativ B för Q1-offert', ownerId: '@Anna', status: 'proposed', conceptNodeId: 'mm_dec', visibilityPartition: 'office'},
  {id: 'dec_pf_priv', title: 'PRIVAT_BESLUT_6633', ownerId: '@Anna', status: 'proposed', visibilityPartition: 'private', ownerPrincipalId: 'u:anna'}
 ]);

 const [decTok, todoTok, cntTok, whlTok] = [
  '{{beslut:Vi kör alternativ B !@Eva#demo_pf_dec}}',
  '{{todo:Skicka kundoffert !@Anna @fredag#demo_pf_todo}}',
  '{{räknare:Beslutspunkter; 3; steg:1#demo_pf_cnt}}',
  '{{hjul:Alternativ A; Alternativ B; Alternativ C#demo_pf_whl}}'
 ];
 const decId = parseDecisionToken(decTok, {scopeId: 'sheet_1:B2'}).id;
 const todoId = parseTodoToken(todoTok, {scopeId: 'sheet_1:B3'}).id;
 const cntId = parseCounterToken(cntTok, {scopeId: 'sheet_1:B4'}).id;
 const whlId = parseWheelToken(whlTok, {scopeId: 'sheet_1:B5'}).id;

 let notes = createNotesState({id: 'demo_notes_postfile', title: '🧭 Post-File Mötesanteckning'});
 notes = applyNotesOp(
  notes,
  {
   type: 'page:add',
   id: 'page_pf',
   sectionId: 'sec_inbox',
   title: 'Månadsmöte December (Gällande)',
   blocks: [
    {id: 'blk_pf_1', kind: 'heading', level: 1, text: 'Beslut & Nästa Steg'},
    {id: 'blk_pf_2', kind: 'paragraph', text: `${decTok} · ${todoTok} · ${cntTok} · ${whlTok}`}
   ]
  },
  DEMO_ADMIN
 );
 notes.activePageId = 'page_pf';
 Object.assign(notes, {isDemo: true});

 const ark = buildArkSheetDoc(
  'demo_ark_postfile',
  '🧭 Post-File Vardag · Koncept & Beslut',
  [
   ['Arbetsyta / Widget', 200],
   ['Live-widget / Lins', 290],
   ['Värde / Status', 210]
  ],
  [
   ['Arbetsyta / Widget', 'Live-widget / Lins', 'Värde / Status'],
   ['Beslut (Widget)', decTok, '=TOTEXT(B2)'],
   ['Att göra (Widget)', todoTok, '=TONUMBER(B3)'],
   ['Räknare (Widget)', cntTok, '=TONUMBER(B4)'],
   ['Beslutshjul (Widget)', whlTok, '=TOTEXT(B5)'],
   ['Gällande koncept (@kontoret)', '=LINS("typ:koncept status:gällande @kontoret"; "antal")', '{{vy:typ:koncept status:gällande @kontoret | visa kort}}'],
   ['Kontorshändelser', '=HÄNDELSER("typ:händelse @kontoret"; "antal")', '=HÄNDELSER("typ:händelse @kontoret"; "senaste")']
  ],
  {
   [decId]: {kind: 'decision', id: decId, status: 'proposed', title: 'Vi kör alternativ B'},
   [todoId]: {kind: 'todo', id: todoId, done: false, status: 'open', title: 'Skicka kundoffert'},
   [cntId]: {kind: 'counter', id: cntId, baseValue: 3, totalDelta: 0, value: 3, step: 1, actorDeltas: {}},
   [whlId]: {kind: 'wheel', id: whlId, options: ['Alternativ A', 'Alternativ B', 'Alternativ C'], winner: 'Alternativ B', winnerIdx: 1, spinCount: 1}
  }
 );

 return {
  id: 'post-file-vardag',
  title: 'Post-File Vardag: Koncept, Mejl & Beslut',
  subtitle: '4 Concept Hub-flikar · Gällande vs Löst utkast · {{beslut}} {{todo}} {{räknare}} {{hjul}} · Dela skärm tryggt',
  description:
   'Offline-deterministiskt paket för Post-File Concept Hub med alla 4 flikar, Gällande vs Löst utkast, arbetsflödeswidgets och "Dela skärm tryggt" (Audience View) med 0 bytes privatläcka.',
  category: 'Post-File Arbetsyta',
  icon: '🧭',
  primaryTool: 'ark',
  tools: ['ark', 'notes', 'source'],
  seed: 'demo_post_file_vardag_v1',
  tags: ['post-file', 'concept-hub', 'gällande', 'löst-utkast', 'audience-view', 'widgets'],
  docs: {
   ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark)),
   notes,
   source: src,
   graph,
   directory,
   entra,
   actionStore,
   cadenceStore,
   decisionStore,
   calendarCaches: {'u:anna': calCache},
   widgetIds: {decisionId: decId, todoId, counterId: cntId, wheelId: whlId},
   evalContext: {
    now: '2026-12-09T10:00:00Z',
    actor: DEMO_ADMIN,
    viewerPrincipalId: DEMO_ADMIN.id,
    entraPeople,
    actions: [...actionStore.actions.values()],
    audienceView: false,
    isSharedOfficeCalendar: true,
    sharedAllowedPrincipalIds: ['u:anna', 'u:bo']
   }
  },
  steps: [
   {
    id: 'decide-and-spin',
    title: 'Besluta, bocka av {{todo}}, öka {{räknare}} & snurra {{hjul}}',
    detail: 'Uppdaterar arbetsflödeswidgets i Ark-sandlådan.',
    tool: 'ark',
    op: {type: 'demo:ws:updatePostFileWidgets'}
   },
   {
    id: 'bind-loose-draft',
    title: 'Fäst "Löst utkast" på Månadsmöte December (Gällande)',
    detail: 'Flyttar utkastet via bindToConcept in under Koncept & Mål.',
    tool: 'ark',
    op: {type: 'demo:ws:bindLooseDraft'}
   },
   {
    id: 'enable-audience-view',
    title: 'Aktivera "Dela skärm tryggt" (Audience View)',
    detail: 'Döljer privata mejl, kalendermöten och HR-noder (0 bytes läcka).',
    tool: 'ark',
    op: {type: 'demo:ws:setAudienceView', enabled: true}
   }
  ]
 };
}
