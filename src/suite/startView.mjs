// Concept Startvy (Concept Core 3B):
// Blixtsnabb kommandocentral med fokuserat sökfält, subtila klickbara filter-chips,
// "Idag i Outlook" (<20 ms delta-cache + 1-klicks mötesbindning), Pinned, 3-kolumns Action-flöde,
// komponerbar statistik-/ekonomi-grid samt roll-presets (Chef, Konsult, HR).

import {findNodeByExternalBinding} from '../core/node.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';
import {evaluateAccess} from '../core/security.mjs';
import {buildWorkspaceIndex} from '../core/workspaceIndex.mjs';
import {projectCalendarForPrincipal} from '../source/connectors/calendarConnector.mjs';
import {openConceptHubModal} from './conceptHubView.mjs';
import {openDemoGalleryModal} from './demoGalleryModal.mjs';
import {partitionInboxActions} from './myInbox.mjs';
import {escHtml} from './tokens.mjs';

export const START_FILTER_CHIPS = Object.freeze([
 {id: 'actionable', label: 'Att göra nu'},
 {id: 'unlocked', label: 'Precis upplåst'},
 {id: 'waiting', label: 'Väntar'},
 {id: 'tightest_deadline', label: 'Tightast deadline'},
 {id: 'highest_weight', label: 'Högst vikt'},
 {id: 'shared', label: 'Delat'},
 {id: 'my_contributions', label: 'Mina tillägg'}
]);

export const ROLE_PRESETS = Object.freeze({
 chef: Object.freeze({
  id: 'chef',
  label: 'Chef',
  description: 'Fokus på beslut, vikt, teamets flaskhalsar & ekonomi.',
  defaultChips: ['highest_weight', 'unlocked'],
  widgets: ['today_outlook', 'stats_economy', 'actions_flow', 'pinned', 'sharing']
 }),
 konsult: Object.freeze({
  id: 'konsult',
  label: 'Konsult',
  description: 'Dagens möten, egna leveranser & tightast deadline först.',
  defaultChips: ['actionable', 'tightest_deadline'],
  widgets: ['today_outlook', 'actions_flow', 'pinned', 'stats_economy']
 }),
 hr: Object.freeze({
  id: 'hr',
  label: 'HR',
  description: 'Onboarding, blockerade beroenden & delningskontroll.',
  defaultChips: ['shared', 'waiting'],
  widgets: ['actions_flow', 'sharing', 'pinned', 'stats_economy', 'today_outlook']
 })
});

function toIsoDayRange(dayIso, now) {
 const iso = dayIso || new Date(typeof now === 'string' ? Date.parse(now) : Number(now) || Date.now()).toISOString().slice(0, 10);
 return {
  dayIso: iso,
  from: `${iso}T00:00:00Z`,
  to: `${iso}T23:59:59.999Z`
 };
}

/**
 * Läser dagens möten från lokal Outlook delta-cache (<20 ms) med strikt privatskydd
 * och matchar varje möte via `iCalUId` mot bundet Koncept.
 */
export function buildTodayCalendarStrip(
 calendarCache,
 graph,
 viewerPrincipalId,
 {
  dayIso = null,
  now = Date.now(),
  isSharedOfficeCalendar = false,
  sharedAllowedPrincipalIds = [],
  directory = null,
  labelRegistry = null,
  audienceView = false
 } = {}
) {
 if (!calendarCache) {
  return {blocked: false, dayIso: null, events: [], visibleCount: 0, stale: false, syncRecommended: false};
 }
 const range = toIsoDayRange(dayIso, now);
 const proj = projectCalendarForPrincipal(calendarCache, viewerPrincipalId, {
  from: range.from,
  to: range.to,
  isSharedOfficeCalendar,
  sharedAllowedPrincipalIds,
  audienceView,
  now
 });
 if (proj.blocked) {
  return {blocked: true, dayIso: range.dayIso, events: [], visibleCount: 0, stale: false, syncRecommended: false};
 }

 const events = proj.events.map(ev => {
  const bound = graph ? findNodeByExternalBinding(graph, {provider: 'outlook_calendar', iCalUId: ev.iCalUId}) : null;
  const boundAllowed =
   bound && !bound.archived && evaluateAccess(graph, bound.id, viewerPrincipalId, 'READ', {directory, labelRegistry}).allowed ? bound : null;
  return {
   externalId: ev.externalId,
   iCalUId: ev.iCalUId,
   subject: ev.subject,
   startsAt: ev.startsAt,
   endsAt: ev.endsAt,
   location: ev.location || '',
   isPrivateInCalendar: Boolean(ev.isPrivateInCalendar),
   boundConceptId: boundAllowed?.id ?? null,
   boundConceptTitle: boundAllowed?.title ?? null,
   actionLabel: boundAllowed ? 'Öppna möte i Concept' : 'Förbered möte i Concept'
  };
 });

 return {
  blocked: false,
  dayIso: range.dayIso,
  events,
  visibleCount: events.length,
  stale: proj.stale,
  syncRecommended: proj.syncRecommended
 };
}

function filterNodesWithDsl(list, queryStr, {viewerPrincipalId = '', audienceView = false, now = Date.now()} = {}) {
 const q = String(queryStr || '').trim();
 if (!q) return {items: list, dslResult: null};
 const wrapped = list.map(n => ({
  id: n.id,
  kind: n.kind,
  itemType: n.itemType || n.appType || n.kind,
  appType: n.appType,
  title: n.title || '',
  summary: n.summary || '',
  text: n.text || '',
  tags: Array.isArray(n.tags) ? n.tags : [],
  collectionIds: Array.isArray(n.collectionIds) ? n.collectionIds : [],
  participants: Array.isArray(n.participants) ? n.participants : [],
  ownerPrincipalId: n.ownerPrincipalId || n.provenance?.createdBy || '',
  visibilityPartition: n.visibilityPartition || (n.properties?.visibility === 'private' ? 'private' : 'office'),
  status: n.status || (n.archived ? 'arkiverad' : 'gällande'),
  unbound: Boolean(n.unbound ?? n.properties?.unbound),
  occurredAt: n.occurredAt || n.provenance?.updatedAt || n.updatedAt || null,
  weight: Number(n.weight ?? n.properties?.weight) || 0,
  _orig: n,
  _haystack: [
   n.title,
   n.appType,
   ...(Array.isArray(n.tags) ? n.tags : []),
   ...(Array.isArray(n.collectionIds) ? n.collectionIds : []),
   JSON.stringify(n.properties || {})
  ]
   .join(' ')
   .toLowerCase()
 }));
 const dslResult = executeQueryDsl(wrapped, q, {viewerPrincipalId, audienceView, now});
 return {items: dslResult.items.map(it => it._orig), dslResult};
}

function filterActionsWithDsl(list, queryStr, {viewerPrincipalId = '', audienceView = false, now = Date.now()} = {}) {
 const q = String(queryStr || '').trim();
 if (!q) return list;
 const wrapped = list.map(a => ({
  id: a.id,
  kind: 'action',
  itemType: 'krav',
  title: a.title || '',
  summary: a.description || '',
  text: a.description || '',
  tags: Array.isArray(a.tags) ? a.tags : [],
  collectionIds: Array.isArray(a.collectionIds) ? a.collectionIds : [],
  participants: Array.isArray(a.assignees) ? a.assignees : [],
  ownerPrincipalId: a.ownerPrincipalId || '',
  visibilityPartition: a.visibilityPartition || 'office',
  status: a.status === 'done' ? 'klar' : a.status === 'blocked' ? 'blockerad' : 'öppen',
  dueAt: a.dueAt || null,
  occurredAt: a.dueAt || a.updatedAt || a.createdAt || null,
  weight: Number(a.weight) || 1,
  _orig: a
 }));
 return executeQueryDsl(wrapped, q, {viewerPrincipalId, audienceView, now}).items.map(it => it._orig);
}

function sortNodes(list, sortBy) {
 const out = [...list];
 if (sortBy === 'title') {
  out.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'sv'));
 } else if (sortBy === 'opened') {
  out.sort((a, b) => Date.parse(b.lastOpenedAt || 0) - Date.parse(a.lastOpenedAt || 0));
 } else {
  out.sort((a, b) => Date.parse(b.provenance?.updatedAt || b.updatedAt || 0) - Date.parse(a.provenance?.updatedAt || a.updatedAt || 0));
 }
 return out;
}

function sortActionsList(list, {activeChips = new Set(), sortBy = 'recent'} = {}) {
 const out = [...list];
 if (sortBy === 'weight' || activeChips.has('highest_weight')) {
  out.sort((a, b) => (Number(b.weight ?? 1) || 1) - (Number(a.weight ?? 1) || 1) || Date.parse(a.dueAt || '9999-12-31') - Date.parse(b.dueAt || '9999-12-31'));
 } else if (sortBy === 'deadline' || activeChips.has('tightest_deadline')) {
  out.sort((a, b) => Date.parse(a.dueAt || '9999-12-31') - Date.parse(b.dueAt || '9999-12-31') || (Number(b.weight ?? 1) || 1) - (Number(a.weight ?? 1) || 1));
 }
 return out;
}

/**
 * Bygger komplett, zero-leak view-model för Startvyn utifrån roll-preset, aktiva chips, sökning och kalender-cache.
 */
export function buildStartViewModel({
 query = '',
 activeChips = [],
 sortBy = 'recent',
 preset = 'konsult',
 customWidgets = null,
 nodes = [],
 sourceDocs = [],
 legacyRecords = [],
 actions = [],
 unlockedActionIds = [],
 calendarCache = null,
 graph = null,
 viewerPrincipalId = '',
 dayIso = null,
 statsCards = [],
 sharingOverview = null,
 directory = null,
 labelRegistry = null,
 audienceView = false,
 now = Date.now()
} = {}) {
 const presetKey = ROLE_PRESETS[preset] ? preset : 'konsult';
 const presetSpec = ROLE_PRESETS[presetKey];
 const chipSet = new Set(Array.isArray(activeChips) ? activeChips : []);
 const rawQuery = String(query || '').trim();

 const baseNodes =
  Array.isArray(nodes) && nodes.length > 0
   ? nodes
   : graph || sourceDocs.length > 0 || legacyRecords.length > 0
     ? buildWorkspaceIndex({graph, sourceDocs, legacyRecords, viewerPrincipalId, directory, labelRegistry, audienceView, now}).items
     : [];
 const visibleNodes = baseNodes.filter(n => n && !n.redacted && !n.archived && !(audienceView && n.visibilityPartition === 'private'));
 const nodeDsl = filterNodesWithDsl(visibleNodes, rawQuery, {viewerPrincipalId, audienceView, now});
 const pinned = sortNodes(
  nodeDsl.items.filter(n => n.pinned),
  sortBy
 );

 const sharedIds = new Set((Array.isArray(sharingOverview?.items) ? sharingOverview.items : []).map(it => it.nodeId));
 const filteredNodes = sortNodes(
  nodeDsl.items.filter(n => {
   if (chipSet.has('shared')) {
    const hasRules = Array.isArray(n.security?.rules) && n.security.rules.length > 1;
    if (!sharedIds.has(n.id) && !hasRules) return false;
   }
   if (chipSet.has('my_contributions') && viewerPrincipalId) {
    const isMine = n.provenance?.createdBy === viewerPrincipalId || n.provenance?.updatedBy === viewerPrincipalId || n.ownerPrincipalId === viewerPrincipalId;
    if (!isMine) return false;
   }
   return true;
  }),
  sortBy
 );

 const dslFilteredActions = filterActionsWithDsl(Array.isArray(actions) ? actions.filter(Boolean) : [], rawQuery, {
  viewerPrincipalId,
  audienceView,
  now
 });
 const rawFilteredActions = dslFilteredActions.filter(a => {
  if (chipSet.has('my_contributions') && viewerPrincipalId) {
   const isAssignee = Array.isArray(a.assignees) && a.assignees.includes(viewerPrincipalId);
   if (!isAssignee && a.ownerPrincipalId !== viewerPrincipalId) return false;
  }
  return true;
 });

 const partitioned = partitionInboxActions(rawFilteredActions, {unlockedActionIds, now});
 const actionLanes = {
  actionable: sortActionsList(partitioned.actionable, {activeChips: chipSet, sortBy}),
  unlocked: sortActionsList(partitioned.unlocked, {activeChips: chipSet, sortBy}),
  waiting: sortActionsList(partitioned.waiting, {activeChips: chipSet, sortBy}),
  done: partitioned.done
 };

 let visibleActionModes = ['actionable', 'unlocked', 'waiting'];
 const modeChips = ['actionable', 'unlocked', 'waiting'].filter(c => chipSet.has(c));
 if (modeChips.length > 0) visibleActionModes = modeChips;

 const todayOutlook = calendarCache
  ? buildTodayCalendarStrip(calendarCache, graph, viewerPrincipalId, {dayIso, directory, labelRegistry, audienceView, now})
  : {blocked: false, dayIso: null, events: [], visibleCount: 0, stale: false, syncRecommended: false};

 const gridModules = Array.isArray(customWidgets) && customWidgets.length > 0 ? [...customWidgets] : [...presetSpec.widgets];

 const visibleStatsCards = (Array.isArray(statsCards) ? statsCards : []).map(c => ({
  ...c,
  displayValue: c?.redacted || c?.value === null || c?.value === undefined ? '🔒 Maskerad' : `${c.value}${c.unit ? ` ${c.unit}` : ''}`
 }));

 return {
  query: String(query || ''),
  activeChips: [...chipSet],
  sortBy,
  preset: presetKey,
  presetLabel: presetSpec.label,
  gridModules,
  pinned,
  nodes: filteredNodes,
  actionLanes,
  visibleActionModes,
  todayOutlook,
  statsCards: visibleStatsCards,
  sharingItems: Array.isArray(sharingOverview?.items) ? sharingOverview.items : [],
  dslResult: nodeDsl.dslResult
 };
}

/**
 * Renderar tillgänglig, XSS-säker HTML för Concept Startvy.
 */
export function renderStartViewMarkup(vm) {
 const chipSet = new Set(vm.activeChips || []);
 const chipsHtml = START_FILTER_CHIPS.map(
  c =>
   `<button type="button" class="sv-chip${chipSet.has(c.id) ? ' active' : ''}" data-sv-action="toggle-chip" data-chip="${escHtml(c.id)}" aria-pressed="${chipSet.has(c.id) ? 'true' : 'false'}">${escHtml(c.label)}</button>`
 ).join('');

 const presetsHtml = Object.values(ROLE_PRESETS)
  .map(
   p =>
    `<button type="button" class="sv-preset-btn${vm.preset === p.id ? ' active' : ''}" data-sv-action="set-preset" data-preset="${escHtml(p.id)}" aria-pressed="${vm.preset === p.id ? 'true' : 'false'}">${escHtml(p.label)}</button>`
  )
  .join('');

 const pinnedHtml = vm.pinned.length
  ? vm.pinned
     .map(
      n =>
       `<button type="button" class="sv-card sv-pinned-card" data-sv-action="open-node" data-node-id="${escHtml(n.id)}"><span class="sv-pin-star" aria-hidden="true">★</span><span class="sv-card-title">${escHtml(n.title)}</span></button>`
     )
     .join('')
  : '<p class="sv-muted">Inga fastnålade objekt ännu.</p>';

 const outlookHtml = vm.todayOutlook.blocked
  ? '<p class="sv-muted">Privat kalender ej tillgänglig.</p>'
  : vm.todayOutlook.events.length
    ? vm.todayOutlook.events
       .map(
        ev =>
         `<div class="sv-outlook-item" data-ical-uid="${escHtml(ev.iCalUId)}"><div class="sv-outlook-time">${escHtml(ev.startsAt.slice(11, 16))}</div><div class="sv-outlook-main"><strong>${escHtml(ev.subject)}</strong><span class="sv-muted">${escHtml(ev.location || '')}</span></div><button type="button" class="cs-btn" data-sv-action="prepare-meeting" data-ical-uid="${escHtml(ev.iCalUId)}" data-concept-id="${escHtml(ev.boundConceptId || '')}">${escHtml(ev.actionLabel)}</button></div>`
       )
       .join('')
    : '<p class="sv-muted">Inga möten inplanerade idag.</p>';

 const renderActionList = (items, emptyText, isWaiting = false) =>
  items.length
   ? `<ul class="sv-action-list">${items
      .map(
       a =>
        `<li class="sv-action-item" data-action-id="${escHtml(a.id)}"><button type="button" class="sv-check-btn" data-sv-action="complete-action" data-action-id="${escHtml(a.id)}" ${isWaiting ? 'disabled' : ''} aria-label="Markera klar"></button><div class="sv-action-main"><span>${escHtml(a.title)}</span><div class="sv-badges">${a.weight ? `<span class="sv-weight">Vikt ${escHtml(a.weight)}</span>` : ''}${a.dueAt ? `<span class="sv-due">${escHtml(a.dueAt.slice(0, 10))}</span>` : ''}${(a.blockerBadges || []).map(b => `<span class="sv-blocker-pill">${escHtml(b)}</span>`).join('')}</div></div></li>`
      )
      .join('')}</ul>`
   : `<p class="sv-muted">${escHtml(emptyText)}</p>`;

 const sectionsById = {
  today_outlook: `<section class="sv-panel" data-module="today_outlook"><h3>Idag i Outlook</h3>${outlookHtml}</section>`,
  pinned: `<section class="sv-panel" data-module="pinned"><h3>★ Pinned</h3><div class="sv-pinned-row">${pinnedHtml}</div></section>`,
  actions_flow: `<section class="sv-panel" data-module="actions_flow"><h3>Ansvar &amp; Att göra</h3><div class="sv-lanes">${vm.visibleActionModes.includes('actionable') ? `<div class="sv-lane" data-lane="actionable"><h4>Att göra nu (${vm.actionLanes.actionable.length})</h4>${renderActionList(vm.actionLanes.actionable, 'Inget väntar på dig.')}</div>` : ''}${vm.visibleActionModes.includes('unlocked') ? `<div class="sv-lane" data-lane="unlocked"><h4>Precis upplåst (${vm.actionLanes.unlocked.length})</h4>${renderActionList(vm.actionLanes.unlocked, 'Inga nyupplåsta uppgifter.')}</div>` : ''}${vm.visibleActionModes.includes('waiting') ? `<div class="sv-lane" data-lane="waiting"><h4>Väntar (${vm.actionLanes.waiting.length})</h4>${renderActionList(vm.actionLanes.waiting, 'Inget är blockerat.', true)}</div>` : ''}</div></section>`,
  stats_economy: `<section class="sv-panel" data-module="stats_economy"><h3>Statistik &amp; Ekonomi</h3><div class="sv-stats-grid">${vm.statsCards.map(c => `<div class="sv-stat-card" data-redacted="${c.redacted ? 'true' : 'false'}"><div class="sv-stat-title">${escHtml(c.title)}</div><div class="sv-stat-val">${escHtml(c.displayValue)}</div></div>`).join('') || '<p class="sv-muted">Inga mätkort ännu.</p>'}</div></section>`,
  sharing: `<section class="sv-panel" data-module="sharing"><h3>Delat med vem</h3><ul class="sv-list">${
   vm.sharingItems
    .slice(0, 8)
    .map(
     it =>
      `<li><strong>${escHtml(it.redacted ? '🔒 Maskerad' : it.title)}</strong> <span class="sv-muted">${escHtml((it.sharedWith || []).join(', ') || it.mode)}</span></li>`
    )
    .join('') || '<li class="sv-muted">Endast privat material.</li>'
  }</ul></section>`
 };

 const modulesHtml = vm.gridModules.map(id => sectionsById[id] || '').join('');

 return `<div class="concept-startview" data-preset="${escHtml(vm.preset)}">
 <div class="sv-hero">
  <div class="sv-search-wrap" role="search">
   <input type="search" class="sv-search-input" data-sv-search autofocus value="${escHtml(vm.query)}" placeholder="Sök koncept, möten, lappar eller !@actions…" aria-label="Sök i Concept" />
   <div class="sv-presets" role="group" aria-label="Rollanpassade vyer">${presetsHtml}<button type="button" class="sv-preset-btn" data-sv-action="open-concept-hub" title="Öppna översikt i vardagssvenska">🧭 Översikt</button><button type="button" class="sv-preset-btn" data-sv-action="open-messages" title="Öppna Concept | Messages">✉️ Meddelanden</button><button type="button" class="sv-preset-btn sv-demo-btn" data-sv-action="open-demo-gallery" title="Öppna isolerat Demo-galleri">✨ Demo-galleri</button></div>
  </div>
  <div class="sv-chips" role="group" aria-label="Snabbfilter">${chipsHtml}</div>
 </div>
 <div class="sv-grid">${modulesHtml}</div>
</div>`;
}

/**
 * Skapar reaktiv controller för Concept Startvy (fungerar både headless i tester och monterad i DOM).
 */
export function createStartViewController(options = {}) {
 const initPreset = ROLE_PRESETS[options.preset] ? options.preset : 'konsult';
 let state = {
  query: String(options.query || ''),
  activeChips: Array.isArray(options.activeChips) ? [...options.activeChips] : [...ROLE_PRESETS[initPreset].defaultChips],
  sortBy: options.sortBy || 'recent',
  preset: initPreset,
  customWidgets: Array.isArray(options.customWidgets) ? [...options.customWidgets] : null,
  nodes: options.nodes || [],
  actions: options.actions || [],
  unlockedActionIds: options.unlockedActionIds || [],
  calendarCache: options.calendarCache || null,
  graph: options.graph || null,
  viewerPrincipalId: options.viewerPrincipalId || '',
  dayIso: options.dayIso || null,
  statsCards: options.statsCards || [],
  sharingOverview: options.sharingOverview || null,
  audienceView: Boolean(options.audienceView),
  now: options.now || Date.now()
 };

 let mountEl = options.mountEl || null;
 const subscribers = new Set();

 const getViewModel = () => buildStartViewModel(state);

 function notify() {
  const vm = getViewModel();
  if (mountEl) mountEl.innerHTML = renderStartViewMarkup(vm);
  for (const fn of subscribers) fn(vm);
  return vm;
 }

 function toggleChip(chipId) {
  const set = new Set(state.activeChips);
  if (set.has(chipId)) set.delete(chipId);
  else set.add(chipId);
  state = {...state, activeChips: [...set]};
  return notify();
 }

 function setPreset(presetId, {resetChips = true} = {}) {
  const key = ROLE_PRESETS[presetId] ? presetId : 'konsult';
  state = {
   ...state,
   preset: key,
   customWidgets: null,
   ...(resetChips ? {activeChips: [...ROLE_PRESETS[key].defaultChips]} : {})
  };
  return notify();
 }

 function mount(el) {
  mountEl = el;
  if (!mountEl) return;
  mountEl.addEventListener?.('input', ev => {
   if (ev.target?.matches?.('[data-sv-search]')) {
    state = {...state, query: ev.target.value};
    notify();
   }
  });
  mountEl.addEventListener?.('click', ev => {
   const btn = ev.target?.closest?.('[data-sv-action]');
   if (!btn) return;
   const act = btn.getAttribute('data-sv-action');
   if (act === 'toggle-chip') toggleChip(btn.getAttribute('data-chip'));
   else if (act === 'set-preset') setPreset(btn.getAttribute('data-preset'));
   else if (act === 'prepare-meeting') {
    options.onPrepareMeeting?.({
     iCalUId: btn.getAttribute('data-ical-uid'),
     boundConceptId: btn.getAttribute('data-concept-id') || null
    });
   } else if (act === 'open-node') {
    options.onOpenConcept?.(btn.getAttribute('data-node-id'));
   } else if (act === 'complete-action') {
    options.onCompleteAction?.(btn.getAttribute('data-action-id'));
   } else if (act === 'open-demo-gallery') {
    if (typeof options.onOpenDemoGallery === 'function') options.onOpenDemoGallery();
    else openDemoGalleryModal(mountEl?.ownerDocument?.body || mountEl, {themeSourceEl: mountEl});
   } else if (act === 'open-concept-hub') {
    if (typeof options.onOpenConceptHub === 'function') options.onOpenConceptHub();
    else openConceptHubModal(mountEl?.ownerDocument?.body || mountEl, {viewerPrincipalId: options.viewerPrincipalId, themeSourceEl: mountEl});
   } else if (act === 'open-messages') {
    options.onOpenMessages?.();
   }
  });
  notify();
 }

 if (mountEl) mount(mountEl);

 return {
  getViewModel,
  setQuery(q) {
   state = {...state, query: String(q || '')};
   return notify();
  },
  toggleChip,
  setSortBy(sortBy) {
   state = {...state, sortBy};
   return notify();
  },
  setPreset,
  setCustomWidgets(widgets) {
   state = {...state, customWidgets: Array.isArray(widgets) ? [...widgets] : null};
   return notify();
  },
  update(patch = {}) {
   state = {...state, ...patch};
   return notify();
  },
  render: () => renderStartViewMarkup(getViewModel()),
  mount,
  subscribe(fn) {
   subscribers.add(fn);
   return () => subscribers.delete(fn);
  }
 };
}
