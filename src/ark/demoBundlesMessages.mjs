// Isolerat offline-deterministiskt Showcase-paket för Concept | Messages (Demo 9, T-1819).
// Ren ESM utan DOM-beroenden eller importer från protocol/graph.mjs (< 500 rader).

import {extractDataProposalFromMessage, proposalToArkCellBatch} from '../messages/extract.mjs';
import {applyMessagesOp, createMessagesState} from '../messages/model.mjs';
import {applyNotesOp, createNotesState} from '../notes/model.mjs';
import {applyArkOp, createArkState} from './model.mjs';

/** @typedef {import('../types/ark.d.mts').ArkDoc} ArkDoc */
/** @typedef {import('../types/suite.d.mts').DemoBundleSpec} DemoBundleSpec */

const DEMO_ADMIN = Object.freeze({id: 'demo:facilitator', name: 'Facilitator (Demo)', role: 'admin'});
const DEMO_MEMBER = Object.freeze({id: 'u:sara', name: 'Sara Ek', role: 'member'});
const FIXED_NOW = 1765274400000;

function applyArkOps(doc, ops) {
 let cur = doc;
 for (const op of ops) cur = applyArkOp(cur, op, DEMO_ADMIN);
 return cur;
}

/**
 * Bygger demo 9/9: Concept | Messages — Enad inkorg, fryst privat citat & 1-klicks Ark-extraktion.
 * All data är 100 % syntetisk (@example.test) utan riktiga personuppgifter.
 * @returns {DemoBundleSpec}
 */
export function buildMessagesShowcaseDemo() {
 let messages = createMessagesState({
  id: 'demo_messages_unified',
  title: '✉️ Concept | Messages · Enad inkorg & @Notiser',
  createdAt: FIXED_NOW - 7_200_000
 });

 const seedMessages = [
  {
   id: 'msg_demo_priv_salary',
   channel: 'mail',
   stream: 'inbox',
   direction: 'inbound',
   visibilityPartition: 'private',
   ownerPrincipalId: 'u:sara',
   visibility: 'private',
   approvedForPublic: false,
   subject: 'Privat löneram Q4 · Konfidentiellt',
   preview: 'Godkänt ramutrymme: 3,2% (PRIVAT_LON_DEMO_914)',
   bodyText: 'Konfidentiellt HR-besked för Sara: ramutrymme 3,2% (PRIVAT_LON_DEMO_914). Får ej visas i skärmdelning.',
   from: {name: 'HR Demo', email: 'hr-demo@example.test'},
   to: [{name: 'Sara Ek', email: 'sara.ek@example.test'}],
   createdAt: FIXED_NOW - 3_600_000,
   updatedAt: FIXED_NOW - 3_600_000
  },
  {
   id: 'msg_demo_invoice_receipt',
   channel: 'mail',
   stream: 'inbox',
   direction: 'inbound',
   visibilityPartition: 'office',
   visibility: 'org',
   subject: 'Kvitto: Konferenslokal Nord · 14 500 kr',
   preview: 'Totalt belopp: 14 500 SEK inkl. lokal & teknik.',
   bodyText: 'Hej teamet!\n\nFaktura / Kvitto: Konferenslokal Nord.\nSumma att bokföra: 14 500 kr exkl. moms.',
   from: {name: 'Faktura Demo', email: 'faktura@example.test'},
   to: [{name: 'Kontoret Demo', email: 'kontoret@example.test'}],
   attachments: [{name: 'kvitto-konferens.pdf', contentType: 'application/pdf', size: 42810}],
   createdAt: FIXED_NOW - 2_400_000,
   updatedAt: FIXED_NOW - 2_400_000
  },
  {
   id: 'msg_demo_team_sprint',
   channel: 'chat',
   stream: 'team',
   direction: 'inbound',
   visibilityPartition: 'office',
   visibility: 'org',
   subject: 'Team Plattform · Fredagssync',
   preview: '@Sara release-checklista klar för granskning före 15:00.',
   bodyText: '@Sara release-checklista är grön i staging. Kan du signera i Notes?',
   from: {name: 'Erik Lind', email: 'erik.lind@example.test'},
   createdAt: FIXED_NOW - 1_200_000,
   updatedAt: FIXED_NOW - 1_200_000
  },
  {
   id: 'msg_demo_dm_sara',
   channel: 'chat',
   stream: 'dm',
   direction: 'inbound',
   visibilityPartition: 'private',
   ownerPrincipalId: 'u:sara',
   visibility: 'private',
   subject: 'Direktchatt · Anna & Sara',
   preview: 'Kan vi stämma av kalendern innan mötet? (PRIVAT_DM_DEMO_202)',
   bodyText: 'Hej Sara! Kan vi ta en snabb kaffe 10 min innan mötet? PRIVAT_DM_DEMO_202.',
   from: {name: 'Anna Berg', email: 'anna.berg@example.test'},
   createdAt: FIXED_NOW - 900_000,
   updatedAt: FIXED_NOW - 900_000
  },
  {
   id: 'msg_demo_broadcast_q4',
   channel: 'broadcast',
   stream: 'broadcast',
   direction: 'outbound',
   visibilityPartition: 'office',
   status: 'approved',
   visibility: 'public-approved',
   approvedForPublic: true,
   subject: 'Kontorsutskick: Nya säkerhetsrutiner för skärmdelning',
   preview: 'Aktivera alltid Audience View vid presentation i mötesrum.',
   bodyText: 'Påminnelse: använd Audience View ("Dela skärm tryggt") så döljs alla privata mejl och DM automatiskt.',
   from: {name: 'Kontorsledning', email: 'ledning@example.test'},
   createdAt: FIXED_NOW - 600_000,
   updatedAt: FIXED_NOW - 600_000
  }
 ];

 const seedRes = applyMessagesOp(messages, {type: 'msg:upsertBatch', messages: seedMessages}, DEMO_ADMIN, FIXED_NOW);
 if (seedRes.ok && seedRes.state) messages = seedRes.state;
 Object.assign(messages, {isDemo: true});

 const proposal = extractDataProposalFromMessage(seedMessages[1], {
  label: 'Konferenslokal Nord',
  category: 'Kvitto'
 });
 const extractBatch = proposalToArkCellBatch(proposal, {startRow: 2, sheetId: 'sheet_1'});

 let ark = createArkState({id: 'demo_ark_messages', title: '📊 Kvitton & Mejl-budget (Ark)'});
 ark = applyArkOps(ark, [
  {type: 'col:update', sheetId: 'sheet_1', col: 0, patch: {width: 210}},
  {type: 'col:update', sheetId: 'sheet_1', col: 1, patch: {width: 120}},
  {type: 'col:update', sheetId: 'sheet_1', col: 2, patch: {width: 80}},
  {type: 'col:update', sheetId: 'sheet_1', col: 3, patch: {width: 220}},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'A1', raw: 'Post', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'B1', raw: 'Belopp', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'C1', raw: 'Enhet', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'D1', raw: 'Källa', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'A2', raw: 'Resekostnad tåg'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'B2', raw: '3200'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'C2', raw: 'SEK'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'D2', raw: 'Befintlig rad'},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'A5', raw: 'Summa bokförda kvitton', bold: true},
  {type: 'cell:set', sheetId: 'sheet_1', key: 'B5', raw: '=SUM(B2:B4)', bold: true},
  {type: 'range:define', sheetId: 'sheet_1', id: 'nr_demo_receipts', name: 'Mejlkvitton', range: 'A1:D5', visibility: 'org'}
 ]);
 Object.assign(ark, {isDemo: true});

 let notes = createNotesState({id: 'demo_notes_messages', title: '📝 Mötes-PM från Inkorgen'});
 notes = applyNotesOp(
  notes,
  {
   type: 'page:add',
   id: 'page_1',
   title: 'Avstämning · Concept | Messages',
   blocks: [
    {
     id: 'b_msg_org',
     kind: 'paragraph',
     text: 'Delad teamstatus: [[ref:msg:msg_demo_team_sprint|@msg.team-plattform-fredagssync]]'
    },
    {
     id: 'b_msg_frozen',
     kind: 'paragraph',
     text: 'Fryst citat från privat löneram: [[ref:msg:msg_demo_priv_salary|@msg.privat-loneram|snapshot=Godkänt ramutrymme: 3,2%]]'
    }
   ]
  },
  DEMO_ADMIN
 );
 notes.activePageId = 'page_1';
 Object.assign(notes, {isDemo: true});

 return {
  id: 'concept-messages-showcase',
  title: 'Concept | Messages · Enad inkorg & @Notiser',
  subtitle: '4 strömmar · fryst privat citat · Audience View · 1-klick till Ark',
  description:
   'Demonstrerar hur mejl, teamchatt, DM och utskick samlas i en Zero-Leak-inkorg där privata mejl citeras som frysta snapshots i Notes och kvitton extraheras formelsäkert till Ark.',
  category: 'Kommunikation & Zero-Leak',
  icon: '✉️',
  primaryTool: 'ark',
  tools: ['messages', 'ark', 'notes'],
  seed: 'demo_concept_messages_v1',
  tags: ['messages', 'mejl', 'inbox', 'audience-view', 'zero-leak', 'ark'],
  docs: {
   messages,
   ark: /** @type {ArkDoc} */ (/** @type {unknown} */ (ark)),
   notes,
   evalContext: {
    now: '2026-12-09T10:00:00Z',
    actor: {...DEMO_MEMBER, via: 'host'},
    viewerPrincipalId: 'u:sara',
    isSharedOfficeCalendar: true,
    sharedAllowedPrincipalIds: ['u:sara', 'u:anna']
   }
  },
  steps: [
   {
    id: 'step_extract_ark',
    title: 'Extrahera kvittot "Konferenslokal Nord" (14 500 kr) till Ark',
    detail: 'Kör proposalToArkCellBatch formelsäkert till rad 3 i Ark och uppdaterar =SUM(B2:B4).',
    tool: 'ark',
    op: extractBatch
   },
   {
    id: 'step_note_ref',
    title: 'Infoga referens till kontorsutskick i Notes',
    detail: 'Kopplar det godkända utskicket till Notes utan att exponera privata bilagor.',
    tool: 'notes',
    op: {
     type: 'block:add',
     pageId: 'page_1',
     id: 'b_msg_pub',
     kind: 'paragraph',
     text: 'Publikt utskick: [[ref:msg:msg_demo_broadcast_q4|@msg.kontorsutskick-sakerhetsrutiner]]'
    }
   },
   {
    id: 'step_mark_team_read',
    title: 'Markera teamtråd som läst för Sara',
    detail: 'Uppdaterar endast Saras personliga readStateByActor.',
    tool: 'messages',
    op: {type: 'msg:markRead', id: 'msg_demo_team_sprint', read: true}
   },
   {
    id: 'step_audience_view',
    title: 'Aktivera Audience View ("Dela skärm tryggt")',
    detail: 'Döljer omedelbart alla privata mejl och DM (0 count-leak & 0 bytes i DOM/modell).',
    tool: 'messages',
    op: {type: 'audience:set', enabled: true}
   }
  ]
 };
}
