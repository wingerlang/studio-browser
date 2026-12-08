// Deklarativ profilmotor för Concept Entity Views (`Person`, `Plats`, `Krets`, `Händelse`) (`T-1832`).
// Producerar Zero-Leak `EntityViewModel` & 1-klicks `EntityPortalItem`-lista ovanpå `entityIdentity.mjs`.
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 500 rader, 0 `any`).

import {createPersonIdentityResolver, parseEntityKey} from './entityIdentity.mjs';
import {
 ENTITY_DEPTH_TIERS,
 canViewerSeeDepthTier,
 collectEventDocuments,
 evaluateDepthTierWithoutAudience,
 findSharedRegisterDocument,
 isEntityModuleEnabled,
 mergeCustomEntityBlocks,
 mergeUniqueDocs,
 normalizePlacesMap,
 normalizeScopeId,
 partitionPersonRoles,
 resolveInheritedPlaceDocs,
 resolvePlaceHierarchy
} from './entityLensHelpers.mjs';

export {ENTITY_DEPTH_TIERS, canViewerSeeDepthTier, partitionPersonRoles, resolveInheritedPlaceDocs, resolvePlaceHierarchy};

/**
 * @typedef {{
 *  viewerPrincipalId?: string,
 *  directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null,
 *  resolver?: import('../types/core.d.mts').PersonIdentityResolver | null,
 *  people?: unknown,
 *  places?: unknown,
 *  circles?: Array<Record<string, unknown>>,
 *  events?: Array<Record<string, unknown>>,
 *  actions?: Array<Record<string, unknown>>,
 *  roles?: import('../types/core.d.mts').EntityRoleAssignment[],
 *  documents?: import('../types/core.d.mts').EntityDocumentRef[],
 *  backlinks?: Array<Record<string, unknown>>,
 *  backlinkIndex?: { forEntity: (entityKey: string) => { items?: Array<Record<string, unknown>> } | null } | null,
 *  activeOfficeId?: string | null,
 *  audienceView?: boolean,
 *  now?: number | string,
 *  enabledModules?: readonly string[] | Record<string, boolean> | null,
 *  extraBlocks?: Array<Record<string, unknown>>
 * }} EntityLensContext
 */

export const ENTITY_PROFILES = Object.freeze({
 person: Object.freeze({
  kind: /** @type {import('../types/core.d.mts').EntityKind} */ ('person'),
  label: 'Person',
  standardBlocks: ['overview', 'roles', 'equipment', 'upcoming_events', 'actions', 'recent_documents', 'backlinks'],
  elevatedSectionTitle: 'Ledning & Uppföljning',
  elevatedBlocks: ['assignments_utilization', 'amo_status', 'career_notes']
 }),
 place: Object.freeze({
  kind: /** @type {import('../types/core.d.mts').EntityKind} */ ('place'),
  label: 'Plats',
  standardBlocks: ['quick_facts', 'handbook', 'equipment_register', 'policies', 'event_documents', 'colleagues', 'upcoming_events', 'circles', 'backlinks'],
  elevatedSectionTitle: 'Ledning & Drift',
  elevatedBlocks: ['management_ops']
 }),
 circle: Object.freeze({
  kind: /** @type {import('../types/core.d.mts').EntityKind} */ ('circle'),
  label: 'Krets',
  defaultBlocks: ['goals', 'upcoming_events', 'actions', 'materials', 'timeline', 'roles'],
  elevatedSectionTitle: 'Kretsledning',
  elevatedBlocks: []
 }),
 event: Object.freeze({
  kind: /** @type {import('../types/core.d.mts').EntityKind} */ ('event'),
  label: 'Händelse',
  standardBlocks: ['meeting_package', 'participants', 'actions_decisions'],
  elevatedSectionTitle: 'Facilitator & Förberedelse',
  elevatedBlocks: ['facilitator_prep']
 })
});

const CIRCLE_BLOCK_TITLES = Object.freeze({
 snapshot_diff: 'Förändringar sedan förra mötet',
 subject_matrix: 'Personläge-matris',
 timeline: 'Tidslinje',
 goals: 'Mål & Årshjul',
 upcoming_events: 'Kommande möten',
 actions: 'Åtgärder & Beslut',
 materials: 'Styrdokument & Material',
 roles: 'Roller i kretsen'
});

const blk = (id, kind, title, items, emptyText = '', depthTier = 'standard', elevated = false, extra = {}) => ({
 id,
 kind,
 title,
 depthTier,
 elevated,
 emptyText,
 items,
 ...extra
});

function checkItemVisibility(item, tierCtx, viewer, checkAudience) {
 if (!item || item.redacted || item.invisible || item.accessDenied) return false;
 const isPersonal = item.visibility === 'personal' || item.visibilityPartition === 'private';
 if (isPersonal) {
  if (checkAudience && tierCtx.audienceView) return false;
  if (!item.ownerPrincipalId) return false;
  const ok = tierCtx.resolver
   ? tierCtx.resolver.matchesPerson(viewer, item.ownerPrincipalId, {viewerPrincipalId: viewer})
   : String(item.ownerPrincipalId) === viewer;
  if (!ok) return false;
 }
 if (item.confidentiality === 'circle_only' && ((checkAudience && tierCtx.audienceView) || item.isMember !== true)) return false;
 const itemCtx = {...tierCtx, ownerPrincipalId: item.ownerPrincipalId ?? tierCtx.ownerPrincipalId};
 return checkAudience ? canViewerSeeDepthTier(item.depthTier || 'standard', itemCtx) : evaluateDepthTierWithoutAudience(item.depthTier || 'standard', itemCtx);
}

function buildFilteredBlocks(rawBlocks, tierCtx, viewer) {
 const standard = [];
 const elevated = [];
 let visibleElevatedItems = 0;
 let hiddenByAudienceCount = 0;

 for (const spec of rawBlocks) {
  if (spec.module && !isEntityModuleEnabled(spec.module, tierCtx.enabledModules)) continue;
  const tier = spec.depthTier || 'standard';
  const rawItems = Array.isArray(spec.items) ? spec.items : [];
  const visibleItems = [];
  for (const item of rawItems) {
   const withTier = {...item, depthTier: item?.depthTier || tier};
   if (checkItemVisibility(withTier, tierCtx, viewer, true)) {
    visibleItems.push(item);
    if (withTier.depthTier !== 'standard') visibleElevatedItems += 1;
   } else if (tierCtx.audienceView && checkItemVisibility(withTier, tierCtx, viewer, false)) {
    hiddenByAudienceCount += 1;
   }
  }
  const blockAllowed = canViewerSeeDepthTier(tier, tierCtx) || (tier === 'personal' && !tierCtx.ownerPrincipalId && visibleItems.length > 0);
  if (!blockAllowed) continue;
  const blockView = {
   id: spec.id,
   kind: spec.kind,
   title: spec.title,
   depthTier: tier,
   emptyText: spec.emptyText || '',
   ...(spec.module ? {module: spec.module} : {}),
   ...(spec.sourceDocument ? {sourceDocument: spec.sourceDocument} : {}),
   items: visibleItems
  };
  if (spec.elevated !== true) standard.push(blockView);
  else elevated.push(blockView);
 }
 return {standard, elevated, visibleElevatedCount: visibleElevatedItems, hiddenByAudienceCount};
}

function isCircleVisibleToViewer(circle, viewer, audienceView, resolver) {
 if (!circle) return false;
 if (circle.confidentiality !== 'circle_only') return true;
 if (audienceView) return false;
 if (circle.isMember === true) return true;
 if (Array.isArray(circle.memberIds)) {
  return circle.memberIds.some(mid => (resolver ? resolver.matchesPerson(mid, viewer, {viewerPrincipalId: viewer}) : String(mid) === viewer));
 }
 return false;
}

function isEventVisibleToViewer(ev, viewer, audienceView, resolver) {
 if (!ev) return false;
 if (ev.circleConfidentiality === 'circle_only' && (audienceView || ev.circleMember !== true)) return false;
 if (ev.isPrivate && (audienceView || !resolver.matchesPerson(ev.ownerPrincipalId, viewer, {viewerPrincipalId: viewer}))) return false;
 return true;
}

function buildViewModelResponse({entityKey, kind, id, title, subtitle, badges, audienceView, ancestry, filtered, standardTitle, elevatedTitle}) {
 const sections = [{id: 'standard', title: standardTitle, elevated: false, blocks: filtered.standard}];
 if (filtered.elevated.length > 0) sections.push({id: 'elevated', title: elevatedTitle, elevated: true, blocks: filtered.elevated});
 return {
  entityKey,
  kind,
  id,
  title,
  subtitle,
  badges,
  audienceView,
  ancestry,
  sections,
  elevatedIndicator: {visibleElevatedCount: filtered.visibleElevatedCount, hiddenByAudienceCount: filtered.hiddenByAudienceCount}
 };
}

/**
 * Bygger 1-klicks entitetsportaler för Daily-Driver-startvyn (`👤 Jag`, `🏢 Kontor`, `🌐 Bolaget`, `◎ Kretsar`).
 * @param {EntityLensContext} [ctx]
 * @returns {import('../types/core.d.mts').EntityPortalItem[]}
 */
export function buildEntityPortals(ctx = {}) {
 const viewer = String(ctx.viewerPrincipalId || '').trim();
 const audienceView = Boolean(ctx.audienceView);
 const resolver = ctx.resolver || createPersonIdentityResolver(ctx.people || []);
 const placesMap = normalizePlacesMap(ctx.places || []);
 const circles = Array.isArray(ctx.circles) ? ctx.circles : [];
 /** @type {import('../types/core.d.mts').EntityPortalItem[]} */
 const portals = [];

 const meRes = viewer ? resolver.resolve(viewer, {viewerPrincipalId: viewer}) : null;
 if (meRes?.ok) {
  portals.push({
   entityKey: /** @type {import('../types/core.d.mts').EntityKey} */ ('person:me'),
   kind: 'person',
   title: 'Jag',
   subtitle: [meRes.person.jobTitle, meRes.person.officeName].filter(Boolean).join(' · ') || meRes.person.displayName,
   badge: 'Person'
  });
 }

 const preferredOfficeId = String(ctx.activeOfficeId || (meRes?.ok ? meRes.person?.officeId : '') || '');
 const officePlaces = [...placesMap.values()].filter(p => p.id.startsWith('office:'));
 const primaryOffice =
  officePlaces.find(p => p.id === preferredOfficeId || p.id === `office:${preferredOfficeId}` || String(p.officeId || '') === preferredOfficeId) ||
  officePlaces[0];
 if (primaryOffice) {
  portals.push({
   entityKey: primaryOffice.entityKey,
   kind: 'place',
   title: String(primaryOffice.title || primaryOffice.name || primaryOffice.id),
   subtitle: 'Kontor · Handbok & Utrustning',
   badge: 'Kontor'
  });
 }

 const companyPlace = placesMap.get('place:company');
 if (companyPlace) {
  portals.push({
   entityKey: companyPlace.entityKey,
   kind: 'place',
   title: String(companyPlace.title || companyPlace.name || 'Bolaget'),
   subtitle: 'Koncernhandbok & Policys',
   badge: 'Bolaget'
  });
 }

 for (const circle of circles) {
  if (!isCircleVisibleToViewer(circle, viewer, audienceView, resolver)) continue;
  const parsed = parseEntityKey(String(circle.entityKey || `circle:${circle.uuid || circle.id}`));
  if (!parsed) continue;
  portals.push({
   entityKey: parsed.key,
   kind: 'circle',
   title: String(circle.name || circle.title || parsed.id),
   subtitle: circle.confidentiality === 'circle_only' ? 'Sluten krets' : 'Öppen krets',
   badge: String(circle.shortLabel || 'Krets'),
   confidential: circle.confidentiality === 'circle_only'
  });
 }
 return portals;
}

function projectPersonView(parsed, ctx, {viewer, directory, audienceView, now, resolver, documents, readBacklinks}) {
 const resolved = resolver.resolve(parsed.id === 'me' ? 'person:me' : parsed.key, {viewerPrincipalId: viewer});
 if (!resolved.ok) return null;
 const person = resolved.person;
 const allBl = readBacklinks(person.entityKey);
 const roleParts = partitionPersonRoles(Array.isArray(ctx.roles) ? ctx.roles : [], person.canonicalId, {resolver, now});
 const tierCtx = {
  viewerPrincipalId: viewer,
  directory,
  resolver,
  subjectPersonId: person.canonicalId,
  placeId: person.officeId ? `office:${person.officeId}` : null,
  audienceView,
  enabledModules: ctx.enabledModules ?? null
 };
 const myEvents = (Array.isArray(ctx.events) ? ctx.events : []).filter(ev => {
  if (!isEventVisibleToViewer(ev, viewer, audienceView, resolver)) return false;
  const pList = Array.isArray(ev.participants) ? ev.participants : [];
  return pList.some(p => resolver.matchesPerson(p, person.canonicalId)) || resolver.matchesPerson(ev.organizerId, person.canonicalId);
 });
 const myActions = (Array.isArray(ctx.actions) ? ctx.actions : []).filter(
  a =>
   !(a.confidentiality === 'circle_only' && (audienceView || a.circleMember === false)) &&
   (resolver.matchesPerson(a.assigneeId || a.assigneeLabel, person.canonicalId) ||
    (Array.isArray(a.assignees) && a.assignees.some(x => resolver.matchesPerson(x, person.canonicalId))))
 );
 const myDocs = documents.filter(d => d.entityKey === person.entityKey || resolver.matchesPerson(d.ownerPrincipalId, person.canonicalId));
 const roleItems = [
  ...roleParts.activeRoles.map(r => ({...r, temporalState: 'active'})),
  ...roleParts.historicalRoles.map(r => ({...r, temporalState: 'historical'}))
 ];
 const eqItems = allBl.filter(b => b.category === 'equipment');
 const asgnItems = allBl.filter(b => b.category === 'assignments');
 const amoItems = allBl.filter(b => b.category === 'amo' || b.depthTier === 'elevated:amo');
 const otherBl = allBl.filter(b => b.category !== 'equipment' && b.category !== 'assignments' && b.category !== 'amo' && b.depthTier !== 'elevated:amo');
 const careerItems = myDocs.filter(d => d.slot === 'career_notes' || d.depthTier === 'elevated:manager' || d.depthTier === 'elevated:hr');
 const genDocs = mergeUniqueDocs(
  myDocs.filter(d => !d.slot || d.slot === 'general'),
  collectEventDocuments(myEvents, documents)
 );

 const rawBlocks = [
  blk('overview', 'overview', 'Profil', [{...person}]),
  blk('roles', 'roles', 'Roller & Rollhistorik', roleItems, 'Inga roller registrerade.'),
  blk('equipment', 'equipment', 'Min utrustning', eqItems, 'Ingen länkad utrustning ännu.', 'self_or_manager', false, {
   module: 'equipment',
   sourceDocument: findSharedRegisterDocument(documents, 'equipment', person.officeId)
  }),
  blk('upcoming_events', 'events', 'Kommande händelser', myEvents, 'Inga kommande händelser.'),
  blk('actions', 'actions', 'Uppgifter', myActions, 'Inga öppna uppgifter.'),
  blk('recent_documents', 'documents', 'Dokument', genDocs, 'Inga dokument ännu.'),
  blk('backlinks', 'backlinks', 'Omnämnanden & Länkar', otherBl, 'Inga synliga omnämnanden.'),
  blk('assignments_utilization', 'assignments', 'Uppdrag & Beläggning', asgnItems, 'Ingen bemanningsdata.', 'elevated:manager', true, {module: 'assignments'}),
  blk('amo_status', 'amo', 'AMO & Arbetsmiljöhistorik', amoItems, 'Inga AMO-poster.', 'elevated:amo', true, {module: 'amo'}),
  blk('career_notes', 'notes', 'Karriär- & 1:1-anteckningar', careerItems, 'Inga chefsanteckningar.', 'elevated:manager', true, {module: 'career'})
 ];
 return buildViewModelResponse({
  entityKey: person.entityKey,
  kind: 'person',
  id: person.canonicalId,
  title: parsed.id === 'me' ? `${person.displayName} (Jag)` : person.displayName,
  subtitle: [person.jobTitle, person.officeName, person.email].filter(Boolean).join(' · '),
  badges: roleParts.activeRoles.map(r => r.roleLabel),
  audienceView,
  ancestry: person.officeId ? [{entityKey: `place:office:${person.officeId}`, title: person.officeName || person.officeId}] : [],
  filtered: buildFilteredBlocks(mergeCustomEntityBlocks(rawBlocks, 'person', ctx.extraBlocks), tierCtx, viewer),
  standardTitle: 'Översikt',
  elevatedTitle: ENTITY_PROFILES.person.elevatedSectionTitle
 });
}

function projectPlaceView(parsed, ctx, {viewer, directory, audienceView, resolver, documents, readBacklinks}) {
 const placesMap = normalizePlacesMap(ctx.places || []);
 const place = placesMap.get(parsed.key);
 if (!place) return null;
 const {chain, docs: inheritedDocs} = resolveInheritedPlaceDocs(parsed.key, placesMap, documents);
 const tierCtx = {
  viewerPrincipalId: viewer,
  directory,
  resolver,
  placeId: place.id,
  parentPlaceIds: chain.slice(1).map(p => p.id),
  audienceView,
  enabledModules: ctx.enabledModules ?? null
 };
 const colleagues = resolver.list().filter(p => p.officeId && (p.officeId === place.officeId || `office:${p.officeId}` === place.id));
 const placeCircles = (Array.isArray(ctx.circles) ? ctx.circles : []).filter(
  c => (c.placeId === place.id || `office:${c.officeId}` === place.id) && isCircleVisibleToViewer(c, viewer, audienceView, resolver)
 );
 const placeEvents = (Array.isArray(ctx.events) ? ctx.events : []).filter(
  ev => (ev.placeId === place.id || `office:${ev.officeId}` === place.id) && isEventVisibleToViewer(ev, viewer, audienceView, resolver)
 );
 const hbDocs = inheritedDocs.filter(d => d.slot === 'handbook' || d.slot === 'intranet');
 const eqDocs = inheritedDocs.filter(d => d.slot === 'equipment');
 const polDocs = inheritedDocs.filter(d => d.slot === 'policy');
 const eventDocs = mergeUniqueDocs(
  collectEventDocuments(placeEvents, documents),
  inheritedDocs.filter(d => !d.slot || d.slot === 'general')
 );
 const mgmtDocs = inheritedDocs.filter(d => d.slot === 'management_ops' || d.depthTier === 'elevated:manager' || d.depthTier === 'elevated:hr');
 const qFacts = Array.isArray(place.quickFacts) ? place.quickFacts : [];

 const rawBlocks = [
  blk('quick_facts', 'quick_facts', 'Snabbfakta, Portkoder & WiFi', qFacts, 'Inga snabbfakta inlagda.'),
  blk('handbook', 'documents', 'Kontorshandbok & Intranät', hbDocs, 'Inga handbokssidor ännu.'),
  blk('equipment_register', 'documents', 'Utrustning & IT-register', eqDocs, 'Inget utrustningsregister.'),
  blk('policies', 'documents', 'Policys & Styrande länkar', polDocs, 'Inga policys länkade.'),
  blk('event_documents', 'documents', 'Aktiva händelse- & mötesdokument', eventDocs, 'Inga länkade mötesdokument.'),
  blk('colleagues', 'people', 'Kollegor på platsen', colleagues, 'Inga kollegor listade.'),
  blk('upcoming_events', 'events', 'Kommande aktiviteter', placeEvents, 'Inga kommande aktiviteter.'),
  blk('circles', 'circles', 'Kretsar på platsen', placeCircles, 'Inga synliga kretsar.'),
  blk('backlinks', 'backlinks', 'Referenser till platsen', readBacklinks(place.entityKey), 'Inga omnämnanden.'),
  blk('management_ops', 'documents', 'Beläggning, Uppdrag & Drift', mgmtDocs, 'Inga ledningsdokument.', 'elevated:manager', true)
 ];
 return buildViewModelResponse({
  entityKey: place.entityKey,
  kind: 'place',
  id: place.id,
  title: String(place.title || place.name || place.id),
  subtitle: String(place.description || (parsed.subKind === 'company' ? 'Koncern & Bolagsgemensamt' : 'Kontor & Lokal drift')),
  badges: chain.slice(1).map(p => String(p.title || p.name || p.id)),
  audienceView,
  ancestry: chain.slice(1).map(p => ({entityKey: String(p.entityKey), title: String(p.title || p.name || p.id)})),
  filtered: buildFilteredBlocks(mergeCustomEntityBlocks(rawBlocks, 'place', ctx.extraBlocks), tierCtx, viewer),
  standardTitle: 'Plats & Intranät',
  elevatedTitle: ENTITY_PROFILES.place.elevatedSectionTitle
 });
}

/**
 * Projicerar en komplett, Zero-Leak-säkrad `EntityViewModel` för `person`, `place`, `circle` eller `event`.
 * @param {string} entityKeyInput
 * @param {EntityLensContext} [ctx]
 * @returns {import('../types/core.d.mts').EntityViewModel | null}
 */
export function projectEntityView(entityKeyInput, ctx = {}) {
 const parsed = parseEntityKey(entityKeyInput);
 if (!parsed) return null;
 const viewer = String(ctx.viewerPrincipalId || '').trim();
 const directory = ctx.directory || null;
 const audienceView = Boolean(ctx.audienceView);
 const now = ctx.now ?? Date.now();
 const resolver = ctx.resolver || createPersonIdentityResolver(ctx.people || []);
 const documents = Array.isArray(ctx.documents) ? ctx.documents : [];
 const readBacklinks = key => {
  const res = ctx.backlinkIndex && typeof ctx.backlinkIndex.forEntity === 'function' ? ctx.backlinkIndex.forEntity(key) : null;
  return Array.isArray(res?.items) ? res.items : Array.isArray(ctx.backlinks) ? ctx.backlinks : [];
 };
 const shared = {viewer, directory, audienceView, now, resolver, documents, readBacklinks};

 if (parsed.kind === 'person') return projectPersonView(parsed, ctx, shared);
 if (parsed.kind === 'place') return projectPlaceView(parsed, ctx, shared);

 if (parsed.kind === 'circle') {
  const circle = (Array.isArray(ctx.circles) ? ctx.circles : []).find(c => c.entityKey === parsed.key || c.uuid === parsed.id || c.id === parsed.id);
  if (!circle || !isCircleVisibleToViewer(circle, viewer, audienceView, resolver)) return null;
  const cfg = circle.config && typeof circle.config === 'object' ? /** @type {{ blocks?: string[] }} */ (circle.config) : {};
  const blockIds = Array.isArray(cfg.blocks) && cfg.blocks.length > 0 ? cfg.blocks : ENTITY_PROFILES.circle.defaultBlocks;
  const dataByBlock = circle.blocksData && typeof circle.blocksData === 'object' ? /** @type {Record<string, unknown>} */ (circle.blocksData) : {};
  const rawBlocks = blockIds.map(bid => blk(bid, bid, CIRCLE_BLOCK_TITLES[bid] || bid, Array.isArray(dataByBlock[bid]) ? dataByBlock[bid] : []));
  return buildViewModelResponse({
   entityKey: parsed.key,
   kind: 'circle',
   id: parsed.id,
   title: String(circle.name || circle.title || parsed.id),
   subtitle: String(circle.description || ''),
   badges: [circle.confidentiality === 'circle_only' ? 'Sluten krets' : 'Öppen krets'],
   audienceView,
   ancestry: circle.placeId ? [{entityKey: `place:${normalizeScopeId(circle.placeId)}`, title: String(circle.placeName || circle.placeId)}] : [],
   filtered: buildFilteredBlocks(rawBlocks, {viewerPrincipalId: viewer, directory, resolver, placeId: circle.placeId || null, audienceView}, viewer),
   standardTitle: 'Kretsvy',
   elevatedTitle: ENTITY_PROFILES.circle.elevatedSectionTitle
  });
 }

 const event = (Array.isArray(ctx.events) ? ctx.events : []).find(ev => ev.entityKey === parsed.key || ev.uuid === parsed.id || ev.id === parsed.id);
 if (!isEventVisibleToViewer(event, viewer, audienceView, resolver)) return null;
 const facets = Array.isArray(event.facets) ? event.facets : [];
 const participants = (Array.isArray(event.participants) ? event.participants : []).map(p => {
  if (typeof p !== 'string') return p;
  const r = resolver.resolve(p, {viewerPrincipalId: viewer});
  return r.ok ? r.person : {canonicalId: p, entityKey: p.startsWith('person:') ? p : `person:${p}`, displayName: p};
 });
 const actions = Array.isArray(event.actions) ? event.actions : [];
 const facNotes = Array.isArray(event.facilitatorNotes) ? event.facilitatorNotes : [];
 const rawBlocks = [
  blk('meeting_package', 'documents', 'Mötespaket (Agenda, Deck, Ark, Checklista)', facets, 'Inga kopplade ytor ännu.'),
  blk('participants', 'people', 'Deltagare', participants, 'Inga deltagare.'),
  blk('actions_decisions', 'actions', 'Beslut & Uppgifter', actions, 'Inga punkter ännu.'),
  blk('facilitator_prep', 'notes', 'Facilitatorns privata förberedelser', facNotes, 'Inga privata anteckningar.', 'personal', true)
 ];
 return buildViewModelResponse({
  entityKey: parsed.key,
  kind: 'event',
  id: parsed.id,
  title: String(event.title || parsed.id),
  subtitle: [event.date, event.location].filter(Boolean).join(' · '),
  badges: event.circleName ? [String(event.circleName)] : [],
  audienceView,
  ancestry: event.circleUuid ? [{entityKey: `circle:${event.circleUuid}`, title: String(event.circleName || event.circleUuid)}] : [],
  filtered: buildFilteredBlocks(
   rawBlocks,
   {viewerPrincipalId: viewer, directory, resolver, ownerPrincipalId: event.ownerPrincipalId || null, placeId: event.placeId || null, audienceView},
   viewer
  ),
  standardTitle: 'Händelse',
  elevatedTitle: ENTITY_PROFILES.event.elevatedSectionTitle
 });
}
