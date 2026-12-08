// Interaktiv behörighetssandlåda för Live-guiden (`T-1838`): 4 personas × Audience View på riktig motor.
// Ren webbläsar-ESM utan node:*, any eller .innerHTML = (< 260 rader).

import {projectArkSheetForPrincipal} from '../ark/deps.mjs';
import {projectEntityView} from '../core/entityLens.mjs';
import {projectNotesDocForPrincipal} from '../core/layerSecurity.mjs';
import {createPrincipalDirectory} from '../core/securityAccess.mjs';
import {resolveEntityDirectAnswer} from './entityDailyDriver.mjs';

export const SANDBOX_PERSONAS = Object.freeze([
 {id: 'tobias', principalId: 'u:tobias', label: 'Tobias (Konsult)', summary: 'Ser endast öppna kontors- och egna standardlager'},
 {id: 'johannes', principalId: 'u:johannes', label: 'Johannes (AMO)', summary: 'Ser standard + AMO/skyddsombud i Kristianstad'},
 {id: 'roger', principalId: 'u:roger', label: 'Roger (Kontorschef)', summary: 'Ser ledning/beläggning men aldrig HR-lön'},
 {id: 'jennie', principalId: 'u:jennie', label: 'Jennie (HR)', summary: 'Ser HR-kolumner och löneanteckningar men respekterar Audience View'}
]);

const SANDBOX_ENTITIES = Object.freeze([
 {key: 'person:u:tobias', label: 'Person: Tobias'},
 {key: 'place:office:kristianstad', label: 'Plats: Kristianstad'}
]);

function buildSandboxWorld(principalId, audienceView) {
 const directory = createPrincipalDirectory([
  {id: 'org:consid', kind: 'org_unit', parentIds: []},
  {id: 'region:c3', kind: 'org_unit', parentIds: ['org:consid']},
  {id: 'office:kristianstad', kind: 'org_unit', parentIds: ['region:c3']},
  {id: 'role:consultant', kind: 'role', parentIds: []},
  {id: 'role:office_manager', kind: 'role', parentIds: []},
  {id: 'role:hr_partner', kind: 'role', parentIds: []},
  {id: 'role:amo', kind: 'role', parentIds: []},
  {id: 'u:tobias', kind: 'user', parentIds: ['office:kristianstad', 'role:consultant']},
  {id: 'u:johannes', kind: 'user', parentIds: ['office:kristianstad', 'role:consultant', 'role:amo', 'assignment:office:kristianstad:amo']},
  {id: 'u:roger', kind: 'user', parentIds: ['office:kristianstad', 'role:office_manager', 'assignment:office:kristianstad:office_manager']},
  {id: 'u:jennie', kind: 'user', parentIds: ['office:kristianstad', 'role:hr_partner', 'assignment:office:kristianstad:hr_partner']}
 ]);

 const arkDoc = {
  id: 'sb_ark',
  sheets: {
   s1: {
    id: 's1',
    name: 'Översikt',
    columnSecurity: {
     C: {depthTier: 'elevated:manager', denyMode: 'invisible'},
     D: {depthTier: 'elevated:hr', denyMode: 'redacted', labelHint: 'HR'}
    },
    cells: {
     A1: {raw: 'Konsult'},
     B1: {raw: 'Utrustning'},
     C1: {raw: 'Beläggning'},
     D1: {raw: 'HR-lön'},
     A2: {raw: 'Tobias Olsson'},
     B2: {raw: 'MacBook Pro M4'},
     C2: {raw: 'HEMLIG_BELAGGNING_94%'},
     D2: {raw: 'HEMLIG_HR_STEG4'}
    }
   }
  }
 };

 const notesDoc = {
  id: 'sb_notes',
  pages: [
   {
    id: 'p1',
    title: 'Kontorshandbok',
    blocks: [
     {id: 'b_open', kind: 'paragraph', text: 'Portkod Kristianstad: 4820#'},
     {id: 'b_mgr', kind: 'paragraph', depthTier: 'elevated:manager', text: 'HEMLIG_CHEF_DRIFTPLAN'},
     {id: 'b_amo', kind: 'paragraph', depthTier: 'elevated:amo', text: 'HEMLIG_AMO_SKYDDSROND'}
    ]
   }
  ]
 };

 const lensCtx = /** @type {import('../core/entityLens.mjs').EntityLensContext} */ ({
  viewerPrincipalId: principalId,
  directory,
  audienceView,
  now: '2026-12-06T12:00:00Z',
  people: [
   {id: 'u:tobias', displayName: 'Tobias Olsson', handle: 'tobias', officeId: 'kristianstad', officeName: 'Kristianstad', jobTitle: 'Konsult'},
   {
    id: 'u:johannes',
    displayName: 'Johannes Winger-Lang',
    handle: 'johannes',
    officeId: 'kristianstad',
    officeName: 'Kristianstad',
    jobTitle: 'Senior konsult'
   },
   {id: 'u:roger', displayName: 'Roger Olofsson', handle: 'roger', officeId: 'kristianstad', officeName: 'Kristianstad', jobTitle: 'Kontorschef'},
   {id: 'u:jennie', displayName: 'Jennie Lindqvist', handle: 'jennie', officeId: 'kristianstad', officeName: 'Kristianstad', jobTitle: 'HR'}
  ],
  places: [
   {id: 'company', entityKey: 'place:company', title: 'Bolaget'},
   {
    id: 'office:kristianstad',
    entityKey: 'place:office:kristianstad',
    parentPlaceId: 'place:company',
    officeId: 'kristianstad',
    title: 'Kristianstad',
    quickFacts: [{id: 'qf_port', label: 'Portkod', value: '4820#'}]
   }
  ],
  documents: [
   {id: 'd_policy', tool: 'notes', title: 'Bolagets Resepolicy', slot: 'policy', placeId: 'place:company'},
   {
    id: 'd_mgr',
    tool: 'notes',
    title: 'HEMLIG_CHEF_UPPFÖLJNING',
    slot: 'management_ops',
    entityKey: 'place:office:kristianstad',
    depthTier: 'elevated:manager'
   },
   {id: 'd_hr', tool: 'notes', title: 'HEMLIG_HR_UTVECKLING', slot: 'career_notes', entityKey: 'person:u:tobias', depthTier: 'elevated:hr'}
  ],
  backlinks: [
   {id: 'bl_eq', entityKey: 'person:u:tobias', category: 'equipment', depthTier: 'standard', title: 'MacBook Pro M4', summary: 'Tilldelad Tobias'},
   {
    id: 'bl_mgr',
    entityKey: 'person:u:tobias',
    category: 'assignments',
    depthTier: 'elevated:manager',
    title: 'HEMLIG_BELAGGNING_94%',
    summary: 'Kundbeläggning Q4'
   },
   {id: 'bl_amo', entityKey: 'person:u:tobias', category: 'amo', depthTier: 'elevated:amo', title: 'HEMLIG_AMO_ROND', summary: 'Ergonomiuppföljning'}
  ]
 });

 return {directory, arkDoc, notesDoc, lensCtx};
}

/**
 * Kör verkliga Entity View-, Ark-, Notes- & Direktsvarsprojektioner för vald persona i Live-guiden.
 * @param {string} personaId
 * @param {{ entityKey?: string, audienceView?: boolean }} [opts]
 */
export function evaluatePermissionSandboxScenario(personaId, {entityKey = 'person:u:tobias', audienceView = false} = {}) {
 const persona = SANDBOX_PERSONAS.find(p => p.id === personaId) || SANDBOX_PERSONAS[0];
 const t0 = performance.now();
 const {directory, arkDoc, notesDoc, lensCtx} = buildSandboxWorld(persona.principalId, Boolean(audienceView));
 const projOpts = {directory, placeId: 'office:kristianstad', parentPlaceIds: ['region:c3'], audienceView: Boolean(audienceView)};
 const viewModel = projectEntityView(entityKey, lensCtx);
 const arkProj = projectArkSheetForPrincipal(arkDoc, 's1', persona.principalId, {}, projOpts);
 const notesProj = projectNotesDocForPrincipal(notesDoc, persona.principalId, projOpts);
 const directAnswer = resolveEntityDirectAnswer(entityKey.startsWith('place:') ? 'portkod kristianstad' : 'beläggning', lensCtx);
 const elapsedMs = Number((performance.now() - t0).toFixed(3));
 const sections = viewModel?.sections || [];
 const standardTitles = sections.filter(s => !s.elevated).flatMap(s => s.blocks.map(b => b.title));
 const elevatedTitles = sections.filter(s => s.elevated).flatMap(s => s.blocks.filter(b => b.items.length > 0).map(b => b.title));
 const visibleArkCells = Object.keys(arkProj.cells || {}).filter(k => !arkProj.cells[k]?.redacted);
 const visibleNoteBlocks = (notesProj.doc.pages?.[0]?.blocks || []).filter(b => !b.redacted).map(b => b.id);
 return {
  persona,
  entityKey,
  audienceView: Boolean(audienceView),
  standardTitles,
  elevatedTitles,
  visibleArkCells,
  visibleNoteBlocks,
  hiddenByAudienceCount: viewModel?.elevatedIndicator?.hiddenByAudienceCount ?? 0,
  directAnswer,
  elapsedMs
 };
}

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child !== null && child !== undefined && child !== false) {
   node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
  }
 }
 return node;
}

/**
 * Renderar Live-guidens interaktiva behörighetssandlåda som ren DOM (0 .innerHTML =).
 * @param {Document} doc
 * @param {{ sandboxPersona?: string, sandboxEntity?: string, audienceView?: boolean }} state
 */
export function renderPermissionSandboxTab(doc, state) {
 const personaId = state.sandboxPersona || 'tobias';
 const entityKey = state.sandboxEntity || 'person:u:tobias';
 const audienceView = Boolean(state.audienceView);
 const res = evaluatePermissionSandboxScenario(personaId, {entityKey, audienceView});
 const mkBtn = (text, extra = {}) => el(doc, 'button', {type: 'button', text, ...extra});

 return el(doc, 'section', {class: 'sg-card', 'data-guide-permission-sandbox': '1'}, [
  el(doc, 'div', {class: 'sg-head'}, [
   el(doc, 'div', {}, [
    el(doc, 'strong', {text: 'Interaktiv behörighetssandlåda (Zero-Leak)'}),
    el(doc, 'p', {class: 'sg-sub', text: `${res.persona.summary} · projicerad på ${res.elapsedMs} ms`})
   ]),
   mkBtn(audienceView ? '🛡️ Dela skärm tryggt: PÅ' : '🛡️ Dela skärm tryggt', {
    class: `sg-btn${audienceView ? ' is-primary' : ''}`,
    'data-guide-action': 'toggle-audience'
   })
  ]),
  el(
   doc,
   'div',
   {class: 'sg-row'},
   SANDBOX_PERSONAS.map(p => mkBtn(p.label, {class: `sg-chip${p.id === personaId ? ' is-active' : ''}`, 'data-sandbox-persona': p.id}))
  ),
  el(
   doc,
   'div',
   {class: 'sg-row'},
   SANDBOX_ENTITIES.map(ent => mkBtn(ent.label, {class: `sg-chip${ent.key === entityKey ? ' is-active' : ''}`, 'data-sandbox-entity': ent.key}))
  ),
  el(doc, 'div', {class: 'sg-grid', 'data-sandbox-result': '1'}, [
   el(doc, 'article', {class: 'sg-card'}, [
    el(doc, 'strong', {text: 'Synliga block i Entitetsvy'}),
    el(doc, 'span', {class: 'sg-sub', text: `Standard (${res.standardTitles.length}): ${res.standardTitles.join(', ')}`}),
    el(doc, 'span', {
     class: 'sg-sub',
     'data-sandbox-elevated': '1',
     text: res.elevatedTitles.length ? `Känsliga lager: ${res.elevatedTitles.join(', ')}` : 'Känsliga lager: 0 synliga (Zero-Leak)'
    })
   ]),
   el(doc, 'article', {class: 'sg-card'}, [
    el(doc, 'strong', {text: 'Ark-celler & Notes-block'}),
    el(doc, 'span', {class: 'sg-sub', text: `Ark (${res.visibleArkCells.length}): ${res.visibleArkCells.join(', ')}`}),
    el(doc, 'span', {class: 'sg-sub', text: `Notes (${res.visibleNoteBlocks.length}): ${res.visibleNoteBlocks.join(', ')}`}),
    res.hiddenByAudienceCount > 0 ? el(doc, 'span', {class: 'sg-pill is-accent', text: `🛡️ ${res.hiddenByAudienceCount} lager dolda i publikvy`}) : null
   ])
  ])
 ]);
}
