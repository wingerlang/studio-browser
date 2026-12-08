// Gemensamt Concept Shell (Concept Core 3A):
// Samma lätta skelett över alla ~20 appar: tunn delad header, mycket tunn responsiv footer,
// expanderbar vänsterpanel (Pinned, Koncept, Stabil + Adaptiv appzon), Facet-flikar inne i Koncept
// samt valfri 4-tabbs höger-inspector (Actions, Delning & Lås, Tillägg & Historik, Live).

import {normalizeFacilitateState} from '../core/facilitate.mjs';
import {getSuiteBrand, normalizeBrandToolKey, toolShortName} from './brand.mjs';
import {openCommandPalette} from './commandPalette.mjs';
import {describeAccessPill} from './docBar.mjs';
import {createFacilitateBarController, describeFacilitatePill} from './facilitateBar.mjs';
import {applyStudioTheme, escHtml, getStudioTheme} from './tokens.mjs';
import {hasOpenSuiteOverlay} from './toolElementBase.mjs';

export const DEFAULT_PINNED_TOOLS = Object.freeze(['deck', 'whiteboard', 'ark', 'notes', 'pulse']);
export const INSPECTOR_TABS = Object.freeze(['actions', 'sharing', 'contributions', 'live']);

const INSPECTOR_TAB_LABELS = Object.freeze({
 actions: 'Actions',
 sharing: 'Delning & Lås',
 contributions: 'Tillägg & Historik',
 live: 'Live'
});

const SAVE_STATUS_LABELS = Object.freeze({
 saved: 'Sparad',
 saving: 'Sparar…',
 offline: 'Offline-kö',
 error: 'Synkfel'
});

/**
 * Beräknar vänsterpanelens tre appzoner så muskelminnet alltid bevaras:
 * - `stableZone`: behåller exakt ordning av `pinnedTools` (aldrig omkastad av användningsdata)
 * - `adaptiveZone`: lyfter upp de mest relevanta övriga apparna för aktivt Koncept & nylig användning
 * - `overflowTools`: resterande appar som nås via `Cmd+K` / "Fler appar"
 * @param {{
 *  pinnedTools?: readonly string[],
 *  allTools?: readonly string[] | null,
 *  usageStats?: Record<string, { recentCount?: number, recencyBoost?: number }>,
 *  activeConceptAppTypes?: readonly string[],
 *  adaptiveLimit?: number
 * }} [opts]
 */
export function computeAppZones({pinnedTools = DEFAULT_PINNED_TOOLS, allTools = null, usageStats = {}, activeConceptAppTypes = [], adaptiveLimit = 4} = {}) {
 const brand = getSuiteBrand();
 const rawAll = Array.isArray(allTools) && allTools.length > 0 ? allTools : Object.keys(brand.tools);
 const catalog = [];
 const seenAll = new Set();
 for (const t of rawAll) {
  const id = normalizeBrandToolKey(t);
  if (!id || seenAll.has(id)) continue;
  seenAll.add(id);
  catalog.push(id);
 }

 const conceptSet = new Set((Array.isArray(activeConceptAppTypes) ? activeConceptAppTypes : []).map(normalizeBrandToolKey));
 const stableZone = [];
 const stableIds = new Set();

 for (const t of Array.isArray(pinnedTools) ? pinnedTools : DEFAULT_PINNED_TOOLS) {
  const id = normalizeBrandToolKey(t);
  if (!id || stableIds.has(id)) continue;
  stableIds.add(id);
  stableZone.push({
   id,
   label: toolShortName(id),
   pinned: true,
   inConcept: conceptSet.has(id),
   score: 0
  });
 }

 const remaining = catalog
  .filter(id => !stableIds.has(id))
  .map((id, idx) => {
   const stats = usageStats && typeof usageStats === 'object' ? usageStats[id] : null;
   const recentCount = Number(stats?.recentCount ?? 0) || 0;
   const recencyBoost = Number(stats?.recencyBoost ?? 0) || 0;
   const inConcept = conceptSet.has(id);
   const score = (inConcept ? 100 : 0) + recentCount * 10 + recencyBoost;
   return {id, idx, score, inConcept, pinned: false, label: toolShortName(id)};
  });

 remaining.sort((a, b) => b.score - a.score || a.idx - b.idx);
 const limit = Math.max(0, Number(adaptiveLimit) || 0);
 const adaptiveZone = remaining.slice(0, limit).map(({id, label, pinned, inConcept, score}) => ({
  id,
  label,
  pinned,
  inConcept,
  score
 }));
 const overflowTools = remaining.slice(limit).map(({id, label, pinned, inConcept, score}) => ({
  id,
  label,
  pinned,
  inConcept,
  score
 }));

 return {stableZone, adaptiveZone, overflowTools};
}

/**
 * Anpassar den tunna footerns densitet utifrån skärmbredd (`mobile` / `compact` / `desktop`).
 * @param {number} [viewportWidth]
 */
export function computeFooterDensity(viewportWidth = 1280) {
 const width = Math.max(0, Number(viewportWidth) || 0);
 if (width < 640) {
  return {mode: 'mobile', heightPx: 26, showShortcuts: false, showParticipants: false, showSaveDot: true};
 }
 if (width < 1024) {
  return {mode: 'compact', heightPx: 28, showShortcuts: false, showParticipants: true, showSaveDot: true};
 }
 return {mode: 'desktop', heightPx: 28, showShortcuts: true, showParticipants: true, showSaveDot: true};
}

/**
 * Returnerar kanonisk container-maxbredd per C3-vy (`null` för fullbredds dokumentyta).
 * @param {string | null | undefined} viewMode
 * @returns {number | null}
 */
export function computeWorkspaceContainerWidth(viewMode) {
 switch (String(viewMode || 'start').toLowerCase()) {
  case 'room':
   return null;
  case 'calendar':
   return 1680;
  case 'start':
  case 'circles':
  case 'concept':
  case 'economy':
  case 'stats':
  case 'data':
  case 'media':
  case 'messages':
   return 1440;
  default:
   return 1440;
 }
}

/**
 * Globala `+ Nytt` i skalets toppbar visas bara utanför aktiva dokument så dubbletter försvinner i `room`.
 * @param {string | null | undefined} viewMode
 * @returns {boolean}
 */
export function shouldShowGlobalCreateInHeader(viewMode) {
 return String(viewMode || 'start').toLowerCase() !== 'room';
}

/**
 * Beräknar kontextuella urvals- och historikåtgärder för slimmad tool-footer (T-1935).
 * @param {{
 *  selectionCount?: number,
 *  numericCount?: number,
 *  hasFormula?: boolean,
 *  hasMultiCell?: boolean,
 *  canMerge?: boolean,
 *  canSmartMergePick?: boolean,
 *  canUnmerge?: boolean,
 *  canChart?: boolean,
 *  canTable?: boolean,
 *  canNameRange?: boolean,
 *  hasHistory?: boolean,
 *  historySteps?: number,
 *  isTimeTraveling?: boolean,
 *  isEditing?: boolean,
 *  isReadOnly?: boolean,
 *  audienceView?: boolean
 * }} [opts]
 * @returns {{
 *  mode: 'idle' | 'single' | 'numeric' | 'multi-cell',
 *  actions: Array<{ id: string, label: string, icon: string, action: string, primary?: boolean, disabled?: boolean, title: string }>,
 *  showStats: boolean,
 *  showHistoryTrigger: boolean,
 *  historySteps: number
 * }}
 */
export function computeContextualFooterModel({
 selectionCount = 0,
 numericCount = 0,
 hasFormula = false,
 hasMultiCell = false,
 canMerge = false,
 canSmartMergePick = false,
 canUnmerge = false,
 canChart = false,
 canTable = false,
 canNameRange = false,
 hasHistory = false,
 historySteps = 0,
 isTimeTraveling = false,
 isEditing = false,
 isReadOnly = false,
 audienceView = false
} = {}) {
 const count = Math.max(0, Math.trunc(Number(selectionCount) || 0));
 const numCnt = Math.max(0, Math.trunc(Number(numericCount) || 0));
 const steps = Math.max(0, Math.trunc(Number(historySteps) || 0));
 const multi = Boolean(hasMultiCell || count > 1);
 /** @type {'idle' | 'single' | 'numeric' | 'multi-cell'} */
 const mode = count === 0 ? 'idle' : multi ? 'multi-cell' : numCnt > 0 || hasFormula ? 'numeric' : 'single';
 /** @type {Array<{ id: string, label: string, icon: string, action: string, primary?: boolean, disabled?: boolean, title: string }>} */
 const actions = [];

 if (!isReadOnly && !isEditing) {
  if (canUnmerge) {
   actions.push({
    id: 'footer-unmerge',
    label: 'Dela upp',
    icon: 'unmerge',
    action: 'merge-cells',
    title: 'Dela upp sammanslagna celler'
   });
  } else if (multi && canMerge) {
   actions.push({
    id: 'footer-merge',
    label: 'Slå ihop',
    icon: 'merge',
    action: 'merge-cells',
    title: 'Slå ihop markerade celler'
   });
  } else if (count === 1 && canSmartMergePick) {
   actions.push({
    id: 'footer-smart-merge',
    label: 'Slå ihop…',
    icon: 'merge',
    action: 'merge-cells',
    title: 'Välj granne att slå ihop med'
   });
  }

  if (multi && canTable) {
   actions.push({
    id: 'footer-table',
    label: 'Tabell',
    icon: 'table',
    action: 'create-table',
    title: 'Skapa tabell av markeringen'
   });
  }
  if (multi && canChart) {
   actions.push({
    id: 'footer-chart',
    label: 'Diagram',
    icon: 'lineChart',
    action: 'create-chart',
    title: 'Skapa diagram av markeringen'
   });
  }
  if (multi && canNameRange) {
   actions.push({
    id: 'footer-name-range',
    label: 'Namnge område',
    icon: 'tag',
    action: 'name-selection',
    title: 'Namnge markerat område för Ark@-länkar'
   });
  }
 }

 const showHistoryTrigger = Boolean(hasHistory && steps > 0 && !audienceView);

 return {
  mode,
  actions,
  showStats: count > 0,
  showHistoryTrigger,
  historySteps: showHistoryTrigger ? steps : 0
 };
}

/**
 * Bygger flikraden (Översikt + synliga facets) inne i ett aktivt Koncept utan att röja `redacted`-noder.
 */
export function buildConceptFacetBar(conceptNode, facets = [], activeNodeId = null) {
 if (!conceptNode || conceptNode.redacted) return [];
 const effectiveActiveId = activeNodeId || conceptNode.id;
 const items = [
  {
   id: conceptNode.id,
   label: 'Översikt',
   appType: 'overview',
   active: effectiveActiveId === conceptNode.id,
   ariaSelected: effectiveActiveId === conceptNode.id
  }
 ];

 for (const f of Array.isArray(facets) ? facets : []) {
  if (!f || f.redacted) continue;
  const appType = normalizeBrandToolKey(f.appType || 'notes');
  const active = effectiveActiveId === f.id;
  items.push({
   id: f.id,
   label: String(f.title || toolShortName(appType) || 'Vy'),
   appType,
   active,
   ariaSelected: active
  });
 }
 return items;
}

/**
 * Skapar datamodell för den delade tunna headern (`tema`, `spara`, `nytt`, `byt/Cmd+K`, `öppna`, `delning`, `live`, `inspector`).
 */
export function buildShellHeaderModel({
 brand = getSuiteBrand(),
 activeConcept = null,
 activeFacet = null,
 saveStatus = 'saved',
 accessSummary = null,
 liveSession = null,
 facilitate = null,
 theme = 'space',
 inspectorOpen = false,
 leftNavMode = 'rail'
} = {}) {
 const pill = describeAccessPill(accessSummary);
 const appTitle = activeFacet?.appType ? toolShortName(activeFacet.appType) : brand?.suite || 'Concept';
 const breadcrumb = activeConcept?.title
  ? activeFacet?.title && activeFacet.id !== activeConcept.id
   ? `${activeConcept.title} / ${activeFacet.title}`
   : activeConcept.title
  : appTitle;

 const liveOpen = Boolean(liveSession && liveSession.status === 'open');
 const participantCount = liveSession?.participants instanceof Map ? liveSession.participants.size : Number(liveSession?.participantCount ?? 0) || 0;

 return {
  suiteTitle: brand?.suite || 'Concept',
  appTitle,
  breadcrumb,
  saveStatus,
  saveLabel: SAVE_STATUS_LABELS[saveStatus] || SAVE_STATUS_LABELS.saved,
  accessPill: pill,
  liveBadge: {
   active: liveOpen,
   joinCode: liveSession?.joinCode || null,
   participantCount,
   audienceViewActive: Boolean(liveSession?.presentWithAudienceView || liveSession?.audienceViewActive),
   label: liveOpen ? `Live · ${participantCount} inne` : 'Starta Live'
  },
  facilitateBadge: describeFacilitatePill(facilitate),
  theme: String(theme || 'space'),
  inspectorOpen: Boolean(inspectorOpen),
  leftNavMode: leftNavMode === 'expanded' ? 'expanded' : 'rail',
  controls: [
   {id: 'new', label: 'Nytt'},
   {id: 'open', label: 'Öppna'},
   {id: 'switch', label: 'Byt (Cmd+K)', shortcut: 'Cmd+K'},
   {id: 'save', label: SAVE_STATUS_LABELS[saveStatus] || 'Sparad'},
   {id: 'theme', label: `Tema: ${theme || 'space'}`},
   {id: 'share', label: pill.label},
   {id: 'live', label: liveOpen ? 'Live aktiv' : 'Live'},
   {id: 'inspector', label: 'Inspector'}
  ]
 };
}

/**
 * Skapar datamodell för den 4-tabbiga höger-inspectorn (`Actions`, `Delning & Lås`, `Tillägg & Historik`, `Live`).
 */
export function buildInspectorModel({
 activeTab = 'actions',
 activeNode = null,
 actions = [],
 unlockedActionIds = [],
 sharingOverview = null,
 contributionsOnly = false,
 revisions = [],
 canUndo = false,
 canRedo = false,
 liveSession = null
} = {}) {
 const tab = INSPECTOR_TABS.includes(activeTab) ? activeTab : 'actions';
 const unlockedSet = new Set(Array.isArray(unlockedActionIds) ? unlockedActionIds : []);

 const actionable = [];
 const unlocked = [];
 const waiting = [];
 for (const act of Array.isArray(actions) ? actions : []) {
  if (!act || act.status === 'done') continue;
  if (act.status === 'blocked' || act.isActionable === false) {
   waiting.push(act);
  } else if (unlockedSet.has(act.id)) {
   unlocked.push(act);
   actionable.push(act);
  } else {
   actionable.push(act);
  }
 }

 const sharingItems = Array.isArray(sharingOverview?.items)
  ? sharingOverview.items.filter(Boolean).map(it => ({
     nodeId: it.nodeId,
     title: it.redacted ? '🔒 Maskerad nod' : it.title,
     mode: it.mode || 'private',
     redacted: Boolean(it.redacted),
     sharedWith: Array.isArray(it.sharedWith) ? it.sharedWith : []
    }))
  : [];

 const liveOpen = Boolean(liveSession && liveSession.status === 'open');
 const participantCount = liveSession?.participants instanceof Map ? liveSession.participants.size : Number(liveSession?.participantCount ?? 0) || 0;

 return {
  activeTab: tab,
  tabs: INSPECTOR_TABS.map(id => ({
   id,
   label: INSPECTOR_TAB_LABELS[id],
   active: id === tab
  })),
  actions: {
   actionable,
   unlocked,
   waiting,
   counts: {
    actionable: actionable.length,
    unlocked: unlocked.length,
    waiting: waiting.length
   }
  },
  sharing: {
   activeNodeId: activeNode?.id ?? null,
   activeNodeLabels: Array.isArray(activeNode?.security?.labels) ? activeNode.security.labels : [],
   activeNodeRules: Array.isArray(activeNode?.security?.rules) ? activeNode.security.rules : [],
   overviewItems: sharingItems
  },
  contributions: {
   contributionsOnly: Boolean(contributionsOnly),
   canUndo: Boolean(canUndo),
   canRedo: Boolean(canRedo),
   revisions: Array.isArray(revisions) ? revisions : []
  },
  live: {
   active: liveOpen,
   sessionId: liveSession?.id ?? liveSession?.sessionId ?? null,
   joinCode: liveSession?.joinCode ?? null,
   participantCount,
   audienceViewActive: Boolean(liveSession?.presentWithAudienceView || liveSession?.audienceViewActive),
   mobileView: liveSession?.mobileView ?? null
  }
 };
}

function renderInspectorBodyHtml(inspector) {
 if (inspector.activeTab === 'actions') {
  const allOpen = [...inspector.actions.actionable, ...inspector.actions.waiting];
  const rows = allOpen
   .slice(0, 12)
   .map(
    a =>
     `<li class="cs-list-item" data-action-id="${escHtml(a.id)}"><span class="cs-badge">${a.isActionable === false ? 'Väntar' : 'Klar att göra'}</span> <span>${escHtml(a.title)}</span></li>`
   )
   .join('');
  return `<div class="cs-insp-pane" data-pane="actions"><div class="cs-insp-kpis"><span>Att göra: ${inspector.actions.counts.actionable}</span><span>Upplåsta: ${inspector.actions.counts.unlocked}</span><span>Väntar: ${inspector.actions.counts.waiting}</span></div><ul class="cs-list">${rows || '<li class="cs-muted">Inga öppna actions.</li>'}</ul><button type="button" class="cs-btn" data-shell-action="quick-add-action">+ Ny !@action</button></div>`;
 }
 if (inspector.activeTab === 'sharing') {
  const labels = inspector.sharing.activeNodeLabels.map(l => `<span class="cs-pill cs-pill-warn">${escHtml(l)}</span>`).join('');
  const items = inspector.sharing.overviewItems
   .slice(0, 12)
   .map(
    it => `<li class="cs-list-item"><strong>${escHtml(it.title)}</strong> <span class="cs-muted">${escHtml(it.sharedWith.join(', ') || it.mode)}</span></li>`
   )
   .join('');
  return `<div class="cs-insp-pane" data-pane="sharing"><div class="cs-subhead">Aktivt lås</div><div class="cs-pills">${labels || '<span class="cs-muted">Inga begränsande etiketter</span>'}</div><div class="cs-subhead">Delat med vem just nu</div><ul class="cs-list">${items || '<li class="cs-muted">Endast du har åtkomst.</li>'}</ul></div>`;
 }
 if (inspector.activeTab === 'contributions') {
  const revItems = inspector.contributions.revisions
   .slice(0, 8)
   .map(r => `<li class="cs-list-item"><span>${escHtml(r.label || r.op || 'Ändring')}</span> <span class="cs-muted">${escHtml(r.by || '')}</span></li>`)
   .join('');
  return `<div class="cs-insp-pane" data-pane="contributions"><label class="cs-toggle"><input type="checkbox" data-shell-action="toggle-contributions" ${inspector.contributions.contributionsOnly ? 'checked' : ''} /> <span>Visa bara våra tillägg</span></label><div class="cs-row-actions"><button type="button" class="cs-btn" data-shell-action="undo" ${inspector.contributions.canUndo ? '' : 'disabled'}>Ångra (Ctrl+Z)</button><button type="button" class="cs-btn" data-shell-action="redo" ${inspector.contributions.canRedo ? '' : 'disabled'}>Gör om</button></div><ul class="cs-list">${revItems || '<li class="cs-muted">Ingen historik ännu.</li>'}</ul></div>`;
 }
 return `<div class="cs-insp-pane" data-pane="live"><div class="cs-subhead">Live-session</div><p class="cs-muted">${inspector.live.active ? `Kod: <strong>${escHtml(inspector.live.joinCode || '')}</strong> · ${inspector.live.participantCount} anslutna` : 'Ingen pågående live-session'}</p><button type="button" class="cs-btn" data-shell-action="toggle-audience-view" aria-pressed="${inspector.live.audienceViewActive ? 'true' : 'false'}">${inspector.live.audienceViewActive ? 'Audience View: PÅ' : 'Audience View: AV'}</button></div>`;
}

/**
 * Renderar deterministisk, XSS-säker HTML för hela Concept Shell.
 */
export function renderConceptShellMarkup(viewState) {
 const header = viewState.header || buildShellHeaderModel(viewState);
 const zones = viewState.zones || computeAppZones(viewState);
 const footer = viewState.footer || computeFooterDensity(viewState.viewportWidth);
 const facetBar = Array.isArray(viewState.facetBar)
  ? viewState.facetBar
  : buildConceptFacetBar(viewState.activeConcept, viewState.facets, viewState.activeFacet?.id);
 const inspector = viewState.inspector || buildInspectorModel(viewState);
 const leftExpanded = header.leftNavMode === 'expanded';
 const inspectorOpen = Boolean(header.inspectorOpen);
 const pinnedNodes = Array.isArray(viewState.pinnedNodes) ? viewState.pinnedNodes : [];
 const concepts = Array.isArray(viewState.concepts) ? viewState.concepts : [];
 const mainHtml = typeof viewState.mainHtml === 'string' ? viewState.mainHtml : '';

 const renderToolButtons = list =>
  list
   .map(
    t =>
     `<button type="button" class="cs-nav-btn${t.inConcept ? ' in-concept' : ''}" data-shell-action="select-tool" data-tool="${escHtml(t.id)}" title="${escHtml(t.label)}"><span class="cs-nav-dot" aria-hidden="true"></span><span class="cs-nav-label">${escHtml(t.label)}</span></button>`
   )
   .join('');

 const pinnedHtml = pinnedNodes
  .map(
   n =>
    `<button type="button" class="cs-nav-btn" data-shell-action="select-node" data-node-id="${escHtml(n.id)}"><span aria-hidden="true">★</span><span class="cs-nav-label">${escHtml(n.title)}</span></button>`
  )
  .join('');

 const conceptHtml = concepts
  .map(
   c =>
    `<button type="button" class="cs-nav-btn${c.id === viewState.activeConcept?.id ? ' active' : ''}" data-shell-action="select-node" data-node-id="${escHtml(c.id)}"><span aria-hidden="true">◈</span><span class="cs-nav-label">${escHtml(c.title)}</span></button>`
  )
  .join('');

 const facetTabsHtml = facetBar.length
  ? `<div class="cs-facet-bar" role="tablist" aria-label="Konceptvyer">${facetBar
     .map(
      f =>
       `<button type="button" role="tab" class="cs-facet-tab${f.active ? ' active' : ''}" aria-selected="${f.ariaSelected ? 'true' : 'false'}" data-shell-action="select-node" data-node-id="${escHtml(f.id)}">${escHtml(f.label)}</button>`
     )
     .join('')}</div>`
  : '';

 const inspectorTabsHtml = inspector.tabs
  .map(
   t =>
    `<button type="button" role="tab" class="cs-insp-tab${t.active ? ' active' : ''}" aria-selected="${t.active ? 'true' : 'false'}" data-shell-action="select-inspector-tab" data-tab="${escHtml(t.id)}">${escHtml(t.label)}</button>`
  )
  .join('');

 const themeMode = getStudioTheme(header.theme).mode;
 return `<div class="concept-shell" data-theme="${escHtml(header.theme)}" data-theme-mode="${escHtml(themeMode)}" data-left-nav="${escHtml(header.leftNavMode)}" data-inspector="${inspectorOpen ? 'open' : 'closed'}" data-contributions-only="${inspector.contributions.contributionsOnly ? 'true' : 'false'}">
 <header class="cs-header" role="banner">
  <div class="cs-head-left">
   <button type="button" class="cs-icon-btn" data-shell-action="toggle-left-nav" aria-expanded="${leftExpanded ? 'true' : 'false'}" aria-label="Växla sidomeny">☰</button>
   <span class="cs-brand">${escHtml(header.suiteTitle)}</span>
   <span class="cs-crumb">${escHtml(header.breadcrumb)}</span>
  </div>
  <div class="cs-head-actions">
   <button type="button" class="cs-btn cs-cmd-btn" data-shell-action="command-palette" title="Cmd+K">Byt / Sök <kbd>Cmd+K</kbd></button>
   <button type="button" class="cs-btn" data-shell-action="new">Nytt</button>
   <button type="button" class="cs-btn" data-shell-action="open">Öppna</button>
   <button type="button" class="cs-btn" data-shell-action="theme">${escHtml(header.theme)}</button>
   <span class="cs-save-pill" data-state="${escHtml(header.saveStatus)}">${escHtml(header.saveLabel)}</span>
   <button type="button" class="cs-btn cs-share-pill" data-shell-action="select-inspector-tab" data-tab="sharing">${escHtml(header.accessPill.icon)} ${escHtml(header.accessPill.label)}</button>
   <span class="cs-fac-slot" data-shell-fac-slot="1"></span>
   <button type="button" class="cs-btn cs-live-pill" data-state="${header.liveBadge.active ? 'live' : 'idle'}" data-shell-action="select-inspector-tab" data-tab="live">${escHtml(header.liveBadge.label)}</button>
   <button type="button" class="cs-icon-btn" data-shell-action="toggle-inspector" aria-expanded="${inspectorOpen ? 'true' : 'false'}" aria-label="Växla inspector">◨</button>
  </div>
 </header>
 <div class="cs-body">
  <nav class="cs-left" role="navigation" aria-label="Huvudmeny" data-state="${escHtml(header.leftNavMode)}" aria-expanded="${leftExpanded ? 'true' : 'false'}">
   <section class="cs-left-sec" data-zone="pinned"><div class="cs-zone-title">★ Pinned</div>${pinnedHtml}</section>
   <section class="cs-left-sec" data-zone="concepts"><div class="cs-zone-title">◈ Koncept</div>${conceptHtml}</section>
   <section class="cs-left-sec" data-zone="stable"><div class="cs-zone-title">◫ Fästa appar</div>${renderToolButtons(zones.stableZone)}</section>
   <section class="cs-left-sec" data-zone="adaptive"><div class="cs-zone-title">✦ Smarta appar</div>${renderToolButtons(zones.adaptiveZone)}${zones.overflowTools.length ? `<button type="button" class="cs-nav-btn cs-more-btn" data-shell-action="command-palette">+ ${zones.overflowTools.length} appar</button>` : ''}</section>
  </nav>
  <div class="cs-workspace">
   ${facetTabsHtml}
   <main class="cs-main-content" role="main">${mainHtml}</main>
  </div>
  <aside class="cs-inspector" role="complementary" aria-label="Inspector" data-state="${inspectorOpen ? 'open' : 'closed'}">
   <div class="cs-insp-tabs" role="tablist">${inspectorTabsHtml}</div>
   ${renderInspectorBodyHtml(inspector)}
  </aside>
 </div>
 <footer class="cs-footer" role="contentinfo" data-density="${escHtml(footer.mode)}" style="min-height:${footer.heightPx}px">
  <span class="cs-footer-item"><span class="cs-dot" aria-hidden="true"></span> ${escHtml(header.saveLabel)}</span>
  ${footer.showParticipants ? `<span class="cs-footer-item">${escHtml(header.liveBadge.label)}</span>` : ''}
  ${footer.showShortcuts ? `<span class="cs-footer-item cs-muted">Cmd+K Byt · Cmd+B Meny · Cmd+I Inspector</span>` : ''}
 </footer>
</div>`;
}

/**
 * Skapar en reaktiv controller för `Concept Shell` som fungerar både headless i tester och monterad i DOM.
 */
export function createConceptShellController(options = {}) {
 let state = {
  leftNavMode: options.leftNavMode === 'expanded' ? 'expanded' : 'rail',
  inspectorOpen: Boolean(options.inspectorOpen),
  inspectorTab: INSPECTOR_TABS.includes(options.inspectorTab) ? options.inspectorTab : 'actions',
  contributionsOnly: Boolean(options.contributionsOnly),
  viewportWidth: Number(options.viewportWidth ?? 1280) || 1280,
  theme: options.theme || 'space',
  saveStatus: options.saveStatus || 'saved',
  pinnedTools: options.pinnedTools || DEFAULT_PINNED_TOOLS,
  usageStats: options.usageStats || {},
  pinnedNodes: options.pinnedNodes || [],
  concepts: options.concepts || [],
  activeConcept: options.activeConcept || null,
  facets: options.facets || [],
  activeFacet: options.activeFacet || null,
  accessSummary: options.accessSummary || null,
  actions: options.actions || [],
  unlockedActionIds: options.unlockedActionIds || [],
  sharingOverview: options.sharingOverview || null,
  revisions: options.revisions || [],
  canUndo: Boolean(options.canUndo),
  canRedo: Boolean(options.canRedo),
  liveSession: options.liveSession || null,
  facilitate: normalizeFacilitateState(options.facilitate || null),
  mainHtml: options.mainHtml || ''
 };

 let mountEl = options.mountEl || null;
 let facBar = null;
 const subscribers = new Set();

 function ensureFacilitateBar() {
  if (facBar) return facBar;
  facBar = createFacilitateBarController({
   tool: state.activeFacet?.appType || options.tool,
   capabilities: options.facilitateCapabilities,
   getState: () => state.facilitate,
   getContext: options.getFacilitateContext,
   onChange: (nextFac, meta) => {
    state = {...state, facilitate: nextFac};
    options.onFacilitateChange?.(nextFac, meta);
    notify();
   },
   onActions: options.onFacilitateActions
  });
  return facBar;
 }

 function computeViewModel() {
  const activeConceptAppTypes = (state.facets || []).map(f => f?.appType).filter(Boolean);
  const zones = computeAppZones({
   pinnedTools: state.pinnedTools,
   usageStats: state.usageStats,
   activeConceptAppTypes
  });
  const header = buildShellHeaderModel({
   activeConcept: state.activeConcept,
   activeFacet: state.activeFacet,
   saveStatus: state.saveStatus,
   accessSummary: state.accessSummary,
   liveSession: state.liveSession,
   facilitate: state.facilitate,
   theme: state.theme,
   inspectorOpen: state.inspectorOpen,
   leftNavMode: state.leftNavMode
  });
  const facetBar = buildConceptFacetBar(state.activeConcept, state.facets, state.activeFacet?.id);
  const inspector = buildInspectorModel({
   activeTab: state.inspectorTab,
   activeNode: state.activeFacet || state.activeConcept,
   actions: state.actions,
   unlockedActionIds: state.unlockedActionIds,
   sharingOverview: state.sharingOverview,
   contributionsOnly: state.contributionsOnly,
   revisions: state.revisions,
   canUndo: state.canUndo,
   canRedo: state.canRedo,
   liveSession: state.liveSession
  });
  const footer = computeFooterDensity(state.viewportWidth);
  return {
   ...state,
   zones,
   header,
   facetBar,
   inspector,
   footer
  };
 }

 function notify() {
  const vm = computeViewModel();
  if (mountEl) {
   applyStudioTheme(mountEl, vm.header.theme);
   mountEl.innerHTML = renderConceptShellMarkup(vm);
   if (state.facilitate || options.facilitate !== undefined || options.onFacilitateChange) {
    const slot = mountEl.querySelector?.('[data-shell-fac-slot]');
    if (slot) ensureFacilitateBar().mount(slot, options.popoverHostEl || mountEl);
   }
  }
  for (const fn of subscribers) fn(vm);
  return vm;
 }

 function triggerCommandPalette() {
  if (typeof options.onCommandPalette === 'function') {
   options.onCommandPalette();
   return;
  }
  if (!mountEl) return;
  const openDocs = [
   ...(Array.isArray(state.concepts) ? state.concepts : [])
    .filter(c => c && !c.redacted)
    .map(c => ({id: c.id, roomId: c.id, tool: 'overview', title: c.title, badge: 'Koncept'})),
   ...(Array.isArray(state.facets) ? state.facets : [])
    .filter(f => f && !f.redacted)
    .map(f => ({id: f.id, roomId: f.id, tool: f.appType || 'notes', title: f.title, badge: 'Vy'}))
  ];
  openCommandPalette({
   mountEl,
   hostEl: mountEl,
   targetTool: state.activeFacet?.appType || 'studio',
   initialMode: 'hybrid',
   contextOverrides: {
    roomId: state.activeFacet?.id || state.activeConcept?.id || '',
    title: state.activeFacet?.title || state.activeConcept?.title || 'Concept',
    getTheme: () => state.theme,
    setTheme: nextTheme => {
     state = {...state, theme: String(nextTheme || 'space')};
     options.onThemeChange?.(state.theme);
     notify();
    },
    hostDocs: openDocs,
    openDoc: item => options.onSelectNode?.(item.roomId || item.id),
    newDoc: options.onNew ? ({tool, title}) => options.onNew({tool, title}) : null,
    undo: options.onUndo || null,
    redo: options.onRedo || null,
    liveActions: [
     {
      id: 'audience-view',
      title: state.liveSession?.presentWithAudienceView || state.liveSession?.audienceViewActive ? 'Audience View: PÅ' : 'Audience View: AV',
      subtitle: 'Växla skyddat projektorläge',
      icon: '👁',
      active: Boolean(state.liveSession?.presentWithAudienceView || state.liveSession?.audienceViewActive),
      aliases: ['audience', 'projektor'],
      run: () => handleAction('toggle-audience-view')
     },
     {
      id: 'inspector-live',
      title: 'Öppna Live-inspector',
      subtitle: 'Visa live-session och deltagare i högerpanelen',
      icon: '⚡',
      aliases: ['live', 'inspector'],
      run: () => handleAction('select-inspector-tab', {tab: 'live'})
     }
    ],
    extraCommands: [
     {
      id: 'nav',
      trigger: '/nav',
      icon: '☰',
      label: 'Växla sidomeny',
      category: 'Skapa & Vy',
      desc: 'Expandera eller fäll ihop vänsterpanelen (Cmd+B)',
      aliases: ['meny', 'sidebar', 'left'],
      run: () => handleAction('toggle-left-nav')
     },
     {
      id: 'inspector',
      trigger: '/inspector',
      icon: '◨',
      label: 'Växla Inspector',
      category: 'Skapa & Vy',
      desc: 'Öppna eller stäng högerpanelen (Cmd+I)',
      aliases: ['panel', 'actions'],
      run: () => handleAction('toggle-inspector')
     }
    ]
   }
  });
 }

 function handleAction(action, payload = {}) {
  if (action === 'toggle-left-nav') {
   state = {...state, leftNavMode: state.leftNavMode === 'expanded' ? 'rail' : 'expanded'};
   return notify();
  }
  if (action === 'toggle-inspector') {
   state = {...state, inspectorOpen: !state.inspectorOpen};
   return notify();
  }
  if (action === 'select-inspector-tab') {
   const nextTab = INSPECTOR_TABS.includes(payload.tab) ? payload.tab : 'actions';
   state = {...state, inspectorOpen: true, inspectorTab: nextTab};
   return notify();
  }
  if (action === 'toggle-contributions') {
   state = {...state, contributionsOnly: !state.contributionsOnly};
   options.onToggleContributionsOnly?.(state.contributionsOnly);
   return notify();
  }
  if (action === 'toggle-audience-view') {
   const nextVal = !(state.liveSession?.presentWithAudienceView || state.liveSession?.audienceViewActive);
   if (state.liveSession) {
    state = {...state, liveSession: {...state.liveSession, presentWithAudienceView: nextVal, audienceViewActive: nextVal}};
   }
   options.onToggleAudienceView?.(nextVal);
   return notify();
  }
  if (action === 'select-tool') {
   options.onSelectTool?.(payload.tool);
   if (state.viewportWidth < 640 && state.leftNavMode === 'expanded') {
    state = {...state, leftNavMode: 'rail'};
    return notify();
   }
   return computeViewModel();
  }
  if (action === 'select-node') {
   options.onSelectNode?.(payload.nodeId);
   if (state.viewportWidth < 640 && state.leftNavMode === 'expanded') {
    state = {...state, leftNavMode: 'rail'};
    return notify();
   }
   return computeViewModel();
  }
  if (action === 'command-palette') {
   triggerCommandPalette();
   return computeViewModel();
  }
  if (action === 'theme') {
   options.onThemeChange?.(state.theme);
   return computeViewModel();
  }
  if (action === 'new') {
   options.onNew?.();
   return computeViewModel();
  }
  if (action === 'open') {
   options.onOpen?.();
   return computeViewModel();
  }
  if (action === 'undo') {
   options.onUndo?.();
   return computeViewModel();
  }
  if (action === 'redo') {
   options.onRedo?.();
   return computeViewModel();
  }
  if (action === 'quick-add-action') {
   options.onActionQuickAdd?.(state.activeFacet?.id || state.activeConcept?.id || null);
   return computeViewModel();
  }
  return computeViewModel();
 }

 function handleKeyDown(ev) {
  if (!ev) return false;
  const key = String(ev.key || '').toLowerCase();
  const mod = Boolean(ev.metaKey || ev.ctrlKey);
  if (mod && key === 'k') {
   ev.preventDefault?.();
   triggerCommandPalette();
   return true;
  }
  if (mod && key === 'b') {
   if (ev.defaultPrevented) return false;
   ev.preventDefault?.();
   handleAction('toggle-left-nav');
   return true;
  }
  if (mod && key === 'i') {
   ev.preventDefault?.();
   handleAction('toggle-inspector');
   return true;
  }
  if (key === 'escape' && state.inspectorOpen && !hasOpenSuiteOverlay()) {
   state = {...state, inspectorOpen: false};
   notify();
   return true;
  }
  return false;
 }

 function mount(targetEl) {
  mountEl = targetEl;
  if (!mountEl) return;
  mountEl.addEventListener?.('click', ev => {
   const btn = ev.target?.closest?.('[data-shell-action]');
   if (!btn) return;
   handleAction(btn.getAttribute('data-shell-action'), {
    tool: btn.getAttribute('data-tool'),
    nodeId: btn.getAttribute('data-node-id'),
    tab: btn.getAttribute('data-tab')
   });
  });
  notify();
 }

 if (mountEl) mount(mountEl);

 return {
  getState: () => computeViewModel(),
  update(patch = {}) {
   state = {...state, ...patch};
   return notify();
  },
  toggleLeftNav: () => handleAction('toggle-left-nav'),
  setInspectorOpen(open) {
   state = {...state, inspectorOpen: Boolean(open)};
   return notify();
  },
  setInspectorTab: tab => handleAction('select-inspector-tab', {tab}),
  toggleContributionsOnly: () => handleAction('toggle-contributions'),
  setViewportWidth(width) {
   state = {...state, viewportWidth: Number(width) || 1280};
   return notify();
  },
  setFacilitateState(nextFac) {
   state = {...state, facilitate: normalizeFacilitateState(nextFac)};
   facBar?.sync?.();
   return notify();
  },
  getFacilitateController: () => ensureFacilitateBar(),
  handleAction,
  handleKeyDown,
  mount,
  render: () => renderConceptShellMarkup(computeViewModel()),
  subscribe(fn) {
   subscribers.add(fn);
   return () => subscribers.delete(fn);
  },
  destroy() {
   facBar?.destroy?.();
   facBar = null;
   subscribers.clear();
  }
 };
}
