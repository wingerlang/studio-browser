// Enhetlig katalog-, segment-, delnings- och hemvistmotor för Concept-dokument (T-1859).
// Ren webbläsarkompatibel ESM (< 500 rader, 0 .innerHTML =, 0 any, 0 node:*).

import {classifyDocumentByExplicitBinding} from './entityDailyDriver.mjs';

/** @typedef {import('../types/suite.d.mts').ConceptAudienceCircleRef} ConceptAudienceCircleRef */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentAudienceOptions} ConceptDocumentAudienceOptions */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentFilterOptions} ConceptDocumentFilterOptions */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentHomeKind} ConceptDocumentHomeKind */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentListItem} ConceptDocumentListItem */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentSegment} ConceptDocumentSegment */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentSharingInfo} ConceptDocumentSharingInfo */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentVisibility} ConceptDocumentVisibility */
/** @typedef {import('../types/suite.d.mts').SemanticPlaceGroup} SemanticPlaceGroup */
/** @typedef {import('../types/suite.d.mts').SemanticPlaceKind} SemanticPlaceKind */

export const CONCEPT_TOOL_META = Object.freeze({
 ark: Object.freeze({id: 'ark', slug: 'ark', name: 'Ark', fullLabel: 'Concept | Ark', icon: '⊞', tone: 'ark'}),
 notes: Object.freeze({id: 'notes', slug: 'notes', name: 'Notes', fullLabel: 'Concept | Notes', icon: '📝', tone: 'notes'}),
 deck: Object.freeze({id: 'deck', slug: 'deck', name: 'Deck', fullLabel: 'Concept | Deck', icon: '▣', tone: 'deck'}),
 whiteboard: Object.freeze({id: 'whiteboard', slug: 'board', name: 'Board', fullLabel: 'Concept | Board', icon: '◫', tone: 'board'}),
 mindmap: Object.freeze({id: 'mindmap', slug: 'mind', name: 'Mind', fullLabel: 'Concept | Mind', icon: '◈', tone: 'mind'}),
 pulse: Object.freeze({id: 'pulse', slug: 'pulse', name: 'Pulse', fullLabel: 'Concept | Pulse', icon: '◉', tone: 'pulse'}),
 source: Object.freeze({id: 'source', slug: 'source', name: 'Source', fullLabel: 'Concept | Source', icon: '⛁', tone: 'source'}),
 studio: Object.freeze({id: 'studio', slug: 'space', name: 'Space', fullLabel: 'Concept | Space', icon: '◩', tone: 'space'})
});

/** @type {ReadonlyArray<{ id: ConceptDocumentSegment, label: string }>} */
export const CONCEPT_DOCUMENT_SEGMENTS = Object.freeze([
 {id: 'recent_opened', label: 'Senast öppnade'},
 {id: 'recently_modified', label: 'Nyligen ändrat'},
 {id: 'mine_and_shared', label: 'Mina & delat med mig'},
 {id: 'by_tool', label: 'Per verktyg'},
 {id: 'by_home', label: 'Hemvist'},
 {id: 'all', label: 'Alla'}
]);

const INTRANET_KEYWORD_RE =
 /\b(?:intranät|intranet|handbok|handböcker|kontorsdrift|utrustning|rutin|policy|onboarding|ny på kontoret|bolaget|styrdokument|it-register|drift)\b/i;

const str = v => (v === null || v === undefined ? '' : String(v)).trim();
const fold = v => str(v).toLowerCase();

export function normalizeToolId(rawTool) {
 const t = fold(rawTool);
 if (t === 'board') return 'whiteboard';
 if (t === 'mind') return 'mindmap';
 if (t === 'space') return 'studio';
 return t in CONCEPT_TOOL_META ? t : 'whiteboard';
}

export function getConceptToolMeta(rawTool) {
 const id = normalizeToolId(rawTool);
 return CONCEPT_TOOL_META[/** @type {keyof typeof CONCEPT_TOOL_META} */ (id)] || CONCEPT_TOOL_META.whiteboard;
}

/** Formaterar relativ tid på svenska. @param {string | number | null | undefined} iso @param {Date | number} [nowInput] */
export function formatRelativeSwedishTime(iso, nowInput = Date.now()) {
 if (!iso) return 'Nyligen';
 const parsedMs = typeof iso === 'number' ? iso : Date.parse(String(iso));
 if (!Number.isFinite(parsedMs)) return 'Nyligen';
 const nowMs = nowInput instanceof Date ? nowInput.getTime() : Number(nowInput) || Date.now();
 const diffMin = Math.floor((nowMs - parsedMs) / 60_000);
 if (diffMin < 1) return 'Nyss';
 if (diffMin < 60) return `${diffMin} min sedan`;
 const diffHours = Math.floor(diffMin / 60);
 if (diffHours < 24) return `${diffHours} tim sedan`;
 const diffDays = Math.floor(diffHours / 24);
 if (diffDays === 1) return 'Igår';
 if (diffDays < 7) return `${diffDays} dagar sedan`;
 return new Date(parsedMs).toLocaleDateString('sv-SE', {day: 'numeric', month: 'short'});
}

function parseTimestampMs(raw) {
 if (raw === null || raw === undefined || raw === '') return 0;
 if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
 const parsed = Date.parse(String(raw));
 return Number.isFinite(parsed) ? parsed : 0;
}

/** @param {Record<string, unknown>} raw @returns {ConceptDocumentListItem} */
export function normalizeConceptDocument(raw = {}) {
 const id = str(raw.uuid || raw.id || raw.roomId);
 const tool = normalizeToolId(raw.tool || raw.appType || 'whiteboard');
 const visRaw = fold(raw.visibility || raw.visibilityPartition || 'office');
 /** @type {ConceptDocumentVisibility} */
 const visibility =
  visRaw === 'personal' || visRaw === 'private'
   ? 'personal'
   : visRaw === 'users' || visRaw === 'invite'
     ? 'users'
     : visRaw === 'microsoft_groups'
       ? 'microsoft_groups'
       : visRaw === 'public_link' || visRaw === 'public'
         ? 'public_link'
         : 'office';

 const allowedUserIds = Array.isArray(raw.allowedUserIds || raw.allowed_user_ids)
  ? [.../** @type {Array<string|number>} */ (raw.allowedUserIds || raw.allowed_user_ids)]
  : [];
 const allowedGroups = Array.isArray(raw.allowedMicrosoftGroups || raw.allowed_microsoft_groups)
  ? [.../** @type {string[]} */ (raw.allowedMicrosoftGroups || raw.allowed_microsoft_groups)].map(str).filter(Boolean)
  : [];

 const eventUuid = str(raw.eventUuid || raw.event_uuid) || null;
 const eventTitle = str(raw.eventTitle || raw.event_title) || null;
 const circleUuid = str(raw.circleUuid) || str(raw.circle_uuid) || null;
 const circleName = str(raw.circleName) || str(raw.circle_name) || null;
 const circleConfidentiality = fold(raw.circleConfidentiality) || fold(raw.circle_confidentiality) || fold(raw.confidentiality) || null;
 const section = str(raw.section);
 const rawHomeKind = fold(raw.homeKind || raw.home_kind);
 /** @type {ConceptDocumentHomeKind} */
 const homeKind =
  rawHomeKind === 'event' || rawHomeKind === 'circle' || rawHomeKind === 'place' || rawHomeKind === 'standalone'
   ? rawHomeKind
   : eventUuid || eventTitle
     ? 'event'
     : circleUuid || circleName
       ? 'circle'
       : section && section !== 'Fristående dokument'
         ? 'place'
         : 'standalone';

 const homeLabel =
  str(raw.homeLabel || raw.home_label) ||
  (homeKind === 'event' && eventTitle
   ? eventTitle
   : homeKind === 'circle' && circleName
     ? circleName
     : section && section !== 'Fristående dokument'
       ? section
       : 'Fristående');

 const creatorName = str(raw.creatorName || raw.creator_name) || 'Kollega';
 const updatedByName = str(raw.updatedByName || raw.updated_by_name) || creatorName;
 const updatedAt = str(raw.updatedAt || raw.updated_at) || null;
 const lastOpenedAt = str(raw.lastOpenedAt || raw.last_opened_at) || null;
 const openCount = Number(raw.openCount ?? raw.open_count ?? 0) || 0;
 const isCreator = Boolean(raw.isCreator ?? raw.is_creator ?? raw.is_mine);
 const isEditor = Boolean(raw.isEditor ?? raw.is_editor);
 const isSharedWithMe = Boolean(raw.isSharedWithMe ?? raw.is_shared_with_me);
 const hasOpened = Boolean(raw.hasOpened ?? raw.has_opened ?? (lastOpenedAt !== null || openCount > 0));
 const isMine = Boolean(raw.isMine ?? raw.is_mine ?? (isCreator || isEditor || isSharedWithMe || hasOpened));

 return {
  id,
  uuid: id,
  tool,
  title: str(raw.title) || getConceptToolMeta(tool).fullLabel,
  section,
  homeKind,
  homeLabel,
  eventUuid,
  eventTitle,
  circleUuid,
  circleName,
  circleConfidentiality,
  placeKey: str(raw.placeKey || raw.place_key) || null,
  visibility,
  allowedUserIds,
  allowedUserCount: Number(raw.allowedUserCount ?? raw.allowed_user_count ?? allowedUserIds.length) || 0,
  allowedMicrosoftGroups: allowedGroups,
  publicAccess: str(raw.publicAccess || raw.public_access) || 'edit',
  shareUrl: str(raw.shareUrl || raw.share_url) || null,
  shortShareUrl: str(raw.shortShareUrl || raw.short_share_url) || null,
  creatorId: /** @type {string | number | null} */ (raw.creatorId ?? raw.creator_id ?? null),
  creatorName,
  updatedById: /** @type {string | number | null} */ (raw.updatedById ?? raw.updated_by_id ?? null),
  updatedByName,
  updatedAt,
  lastOpenedAt,
  openCount,
  isCreator,
  isEditor,
  isSharedWithMe,
  hasOpened,
  isMine,
  isPinned: Boolean(raw.isPinned ?? raw.is_pinned ?? raw.pinned),
  starred: Boolean(raw.starred),
  url: str(raw.url || `/concept/documents/${encodeURIComponent(id)}`),
  shortUrl: str(raw.shortUrl || raw.short_url) || undefined,
  workspaceUrl: str(raw.workspaceUrl || raw.workspace_url) || undefined,
  entityKey: str(raw.entityKey || raw.entity_key) || undefined,
  entitySlot: str(raw.entitySlot || raw.entity_slot) || undefined,
  placeId: str(raw.placeId || raw.place_id) || undefined
 };
}

/** @param {ConceptDocumentListItem | Record<string, unknown>} doc @returns {ConceptDocumentSharingInfo} */
export function describeDocumentSharing(doc) {
 const item =
  'homeKind' in doc && 'allowedMicrosoftGroups' in doc
   ? /** @type {ConceptDocumentListItem} */ (doc)
   : normalizeConceptDocument(/** @type {Record<string, unknown>} */ (/** @type {unknown} */ (doc)));
 const vis = /** @type {ConceptDocumentVisibility} */ (item.visibility || 'office');
 if (vis === 'personal') {
  return {visibility: 'personal', icon: '🔒', label: 'Bara jag', detail: 'Privat för dig'};
 }
 if (vis === 'microsoft_groups') {
  const groups = item.allowedMicrosoftGroups || [];
  const label = groups.length === 1 ? `Grupp: ${groups[0]}` : groups.length > 1 ? `Grupper (${groups.length})` : 'Grupp';
  return {visibility: 'microsoft_groups', icon: '👥', label, detail: groups.join(', ') || 'Microsoft-grupp'};
 }
 if (vis === 'users') {
  const count = Number(item.allowedUserCount ?? item.allowedUserIds?.length ?? 0);
  const label = count > 0 ? `Utvalda (${count})` : 'Utvalda';
  return {visibility: 'users', icon: '👤', label, detail: label};
 }
 if (vis === 'public_link') {
  return {visibility: 'public_link', icon: '🔗', label: 'Publik länk', detail: 'Delad via länk'};
 }
 return {visibility: 'office', icon: '🏢', label: 'Kontor', detail: 'Hela kontoret'};
}

/** @param {ConceptDocumentListItem | Record<string, unknown>} doc */
export function describeDocumentHome(doc) {
 const item =
  'homeKind' in doc
   ? /** @type {ConceptDocumentListItem} */ (doc)
   : normalizeConceptDocument(/** @type {Record<string, unknown>} */ (/** @type {unknown} */ (doc)));
 const kind = item.homeKind || 'standalone';
 const label = str(item.homeLabel) || 'Fristående';
 const icon = kind === 'event' ? '📅' : kind === 'circle' ? '⭕' : kind === 'place' ? '📍' : '·';
 return {kind, icon, label};
}

/** Returnerar true om dokumentet hör till användaren (skapat, redigerat, delat eller öppnat). @param {ConceptDocumentListItem | Record<string, unknown>} doc */
export function isDocumentMineOrTouched(doc) {
 const item =
  'isCreator' in doc
   ? /** @type {ConceptDocumentListItem} */ (doc)
   : normalizeConceptDocument(/** @type {Record<string, unknown>} */ (/** @type {unknown} */ (doc)));
 return Boolean(item.isMine || item.isCreator || item.isEditor || item.isSharedWithMe || item.hasOpened || item.lastOpenedAt);
}

/**
 * Zero-Leak Audience View-filter: döljer privata, begränsade och konfidentiella cirkel-poster vid skärmdelning.
 * @param {ConceptDocumentListItem | Record<string, unknown> | null | undefined} doc
 * @param {boolean} [audienceView]
 * @param {ConceptDocumentAudienceOptions} [options]
 * @returns {boolean}
 */
export function isDocumentVisibleInAudienceView(doc, audienceView = false, options = {}) {
 if (!audienceView) return true;
 if (!doc || typeof doc !== 'object') return false;
 const raw = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (doc));

 const rawPartition = fold(raw.visibilityPartition);
 if (rawPartition && rawPartition !== 'office' && rawPartition !== 'public_link' && rawPartition !== 'public') {
  return false;
 }

 const rawVis = fold(raw.visibility);
 if (rawVis && rawVis !== 'office' && rawVis !== 'public_link' && rawVis !== 'public') {
  return false;
 }

 const inlineConfidentiality = fold(raw.circleConfidentiality) || fold(raw.circle_confidentiality) || fold(raw.confidentiality);
 if (inlineConfidentiality && inlineConfidentiality !== 'open_office') {
  return false;
 }

 const circleUuid = str(raw.circleUuid) || str(raw.circle_uuid) || null;
 if (circleUuid) {
  const blocked = options?.blockedCircleUuids;
  if (blocked) {
   if (blocked instanceof Set) {
    if (blocked.has(circleUuid)) return false;
   } else {
    for (const id of blocked) {
     if (str(id) === circleUuid) return false;
    }
   }
  }

  const circles = options?.circles;
  if (circles !== undefined && circles !== null) {
   /** @type {ConceptAudienceCircleRef | undefined} */
   let circle;
   if (Array.isArray(circles)) {
    circle = circles.find(c => c && (str(c.uuid) || str(c.id)) === circleUuid);
   } else if (typeof (/** @type {{ get?: unknown }} */ (circles).get) === 'function') {
    circle = /** @type {ReadonlyMap<string, ConceptAudienceCircleRef>} */ (circles).get(circleUuid);
   } else if (typeof circles === 'object' && Object.prototype.hasOwnProperty.call(circles, circleUuid)) {
    circle = /** @type {Record<string, ConceptAudienceCircleRef>} */ (circles)[circleUuid];
   }
   if (!circle || fold(circle.confidentiality) !== 'open_office') {
    return false;
   }
  } else if (inlineConfidentiality !== 'open_office') {
   return false;
  }
 }

 return true;
}

export function isIntranetOrOpsDocument(doc) {
 const explicit = classifyDocumentByExplicitBinding(/** @type {Record<string, unknown>} */ (doc));
 if (explicit.bound) return explicit.semanticKind === 'intranet' || explicit.semanticKind === 'operations';
 const hay = `${str(doc.section)} ${str(doc.title)}`;
 return INTRANET_KEYWORD_RE.test(hay);
}

export function isIntranetOrOpsCircle(circle) {
 const explicit = classifyDocumentByExplicitBinding(/** @type {Record<string, unknown>} */ (circle));
 if (explicit.bound) return explicit.semanticKind === 'intranet' || explicit.semanticKind === 'operations';
 const tags = Array.isArray(circle.tags) ? circle.tags.join(' ') : '';
 const hay = `${str(circle.name)} ${str(circle.description)} ${tags}`;
 return circle.kind === 'company' || INTRANET_KEYWORD_RE.test(hay);
}

function resolveOpenedMs(item, fallbackMap = {}) {
 const dbMs = parseTimestampMs(item.lastOpenedAt);
 const fbMs = Number(fallbackMap?.[item.uuid] ?? 0);
 return Math.max(dbMs, Number.isFinite(fbMs) ? fbMs : 0);
}

/**
 * Filtrerar och rankar Concept-dokument deterministiskt för 1-radslista & in-app Öppna-väljare.
 * @param {ReadonlyArray<ConceptDocumentListItem | Record<string, unknown>>} items
 * @param {ConceptDocumentFilterOptions} [opts]
 * @returns {ConceptDocumentListItem[]}
 */
export function queryConceptDocuments(items, opts = {}) {
 const {
  segment = 'recently_modified',
  tool = 'all',
  query = '',
  homeKind = 'all',
  homeLabel = '',
  allowedCircleNames = null,
  audienceView = false,
  circles,
  blockedCircleUuids,
  pinnedIds = [],
  recentOpenedFallbackMap = {},
  limit = 0
 } = opts;

 const pinnedSet = new Set(pinnedIds.map(String));
 const normTool = tool && fold(tool) !== 'all' ? normalizeToolId(tool) : 'all';
 const q = fold(query);
 const circleSet = Array.isArray(allowedCircleNames) ? new Set(allowedCircleNames.map(fold)) : null;
 const targetHomeLabel = fold(homeLabel);

 const sourceItems = (Array.isArray(items) ? items : []).filter(it =>
  isDocumentVisibleInAudienceView(it, Boolean(audienceView), {circles, blockedCircleUuids})
 );

 const normalized = sourceItems.map(it => {
  const n = normalizeConceptDocument(/** @type {Record<string, unknown>} */ (it));
  const fb = Number(recentOpenedFallbackMap?.[n.uuid] ?? 0);
  const lastOpenedAt = !n.lastOpenedAt && Number.isFinite(fb) && fb > 0 ? new Date(fb).toISOString() : n.lastOpenedAt;
  return {
   ...n,
   lastOpenedAt,
   hasOpened: Boolean(n.hasOpened || lastOpenedAt),
   isMine: Boolean(n.isMine || lastOpenedAt),
   isPinned: Boolean(n.isPinned || pinnedSet.has(n.uuid))
  };
 });

 const filtered = normalized.filter(item => {
  if (circleSet && item.section && !circleSet.has(fold(item.section)) && !isIntranetOrOpsDocument(item)) return false;
  if (normTool !== 'all' && item.tool !== normTool) return false;
  if (homeKind !== 'all' && item.homeKind !== homeKind) return false;
  if (targetHomeLabel && fold(item.homeLabel) !== targetHomeLabel) return false;
  if (segment === 'mine_and_shared' && !isDocumentMineOrTouched(item)) return false;
  if (segment === 'recent_opened' && resolveOpenedMs(item, recentOpenedFallbackMap) === 0 && !item.isPinned) return false;
  if (q) {
   const appMeta = getConceptToolMeta(item.tool);
   const share = describeDocumentSharing(item);
   const hay =
    `${item.title} ${appMeta.name} ${appMeta.fullLabel} ${item.homeLabel || ''} ${item.creatorName || ''} ${item.updatedByName || ''} ${share.label}`.toLowerCase();
   if (!hay.includes(q)) return false;
  }
  return true;
 });

 filtered.sort((a, b) => {
  if (segment === 'recent_opened') {
   const diff = resolveOpenedMs(b, recentOpenedFallbackMap) - resolveOpenedMs(a, recentOpenedFallbackMap);
   if (diff !== 0) return diff;
  }
  const pinDiff = (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
  if (pinDiff !== 0) return pinDiff;
  const updDiff =
   Math.max(parseTimestampMs(b.updatedAt), resolveOpenedMs(b, recentOpenedFallbackMap)) -
   Math.max(parseTimestampMs(a.updatedAt), resolveOpenedMs(a, recentOpenedFallbackMap));
  if (updDiff !== 0) return updDiff;
  return a.title.localeCompare(b.title, 'sv');
 });

 return limit > 0 ? filtered.slice(0, limit) : filtered;
}

function classifyPlaceKind(name, circle) {
 if (circle) {
  const explicit = classifyDocumentByExplicitBinding(/** @type {Record<string, unknown>} */ (circle));
  if (explicit.bound && (explicit.semanticKind === 'operations' || explicit.semanticKind === 'intranet')) return explicit.semanticKind;
  if (isIntranetOrOpsCircle(circle))
   return /\b(?:drift|utrustning|it)\b/i.test(`${str(circle.name)} ${Array.isArray(circle.tags) ? circle.tags.join(' ') : ''}`) ? 'operations' : 'intranet';
 }
 if (/\b(?:drift|utrustning|it)\b/i.test(name)) return 'operations';
 if (INTRANET_KEYWORD_RE.test(name)) return 'intranet';
 return circle ? 'circle' : 'standalone';
}

/** @returns {SemanticPlaceGroup[]} */
export function buildSemanticPlaceGroups(circles = [], documents = [], mediaAssets = [], opts = {}) {
 const audienceView = Boolean(opts.audienceView);
 const visibleDocs = queryConceptDocuments(documents, {
  segment: 'all',
  audienceView,
  circles: Array.isArray(circles) ? /** @type {ReadonlyArray<ConceptAudienceCircleRef>} */ (circles) : undefined
 });
 /** @type {Map<string, SemanticPlaceGroup>} */
 const groups = new Map();
 /** @type {Map<string, Record<string, unknown>>} */
 const circleByKey = new Map();
 const matCountByCircle = new Map();

 for (const mat of Array.isArray(mediaAssets) ? mediaAssets : []) {
  const cu = str(mat?.circleUuid || mat?.circle_uuid);
  if (cu) matCountByCircle.set(cu, (matCountByCircle.get(cu) || 0) + 1);
 }

 for (const circle of Array.isArray(circles) ? circles : []) {
  if (!circle || typeof circle !== 'object') continue;
  if (audienceView && fold(circle.confidentiality) !== 'open_office') continue;
  const key = fold(circle.name);
  if (!key) continue;
  circleByKey.set(key, circle);
  const cu = str(circle.uuid);
  groups.set(key, {
   key,
   name: str(circle.name),
   kind: classifyPlaceKind(str(circle.name), circle),
   description: str(circle.description),
   circle,
   documents: [],
   materialsCount: cu ? matCountByCircle.get(cu) || 0 : 0
  });
 }

 for (const doc of visibleDocs) {
  const rawName = str(doc.section || doc.homeLabel);
  const resolvedName = rawName && rawName !== 'Fristående dokument' && rawName !== 'Fristående' ? rawName : 'Fristående dokument';
  const key = fold(resolvedName);
  let group = groups.get(key);
  if (!group) {
   const matched = circleByKey.get(key) || null;
   const cu = str(matched?.uuid);
   group = {
    key,
    name: str(matched?.name) || resolvedName,
    kind: classifyPlaceKind(resolvedName, matched),
    description:
     str(matched?.description) ||
     (resolvedName === 'Fristående dokument' ? 'Snabba utkast och fristående ytor som ännu inte lagts i en fast plats' : 'Gemensamma dokument och handböcker'),
    circle: matched,
    documents: [],
    materialsCount: cu ? matCountByCircle.get(cu) || 0 : 0
   };
   groups.set(key, group);
  }
  group.documents.push(doc);
 }

 const rank = /** @type {Record<SemanticPlaceKind, number>} */ ({operations: 0, intranet: 1, circle: 2, standalone: 3});
 return [...groups.values()]
  .filter(g => g.documents.length > 0 || g.materialsCount > 0 || g.kind === 'intranet' || g.kind === 'operations')
  .sort((a, b) => rank[a.kind] - rank[b.kind] || b.documents.length - a.documents.length || a.name.localeCompare(b.name, 'sv'));
}
