// Korsverktygs-backlinks och säker snippetextraktion för Entity Views och graphWhereUsed (`T-1833`).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 500 rader, 0 `any`).

import {colIndexToLabel, parseCellKey} from '../ark/formulaRanges.mjs';
import {extractGraphRefs} from '../protocol/graphRefs.mjs';
import {createPersonIdentityResolver, parseEntityKey} from './entityIdentity.mjs';
import {canViewerSeeDepthTier, normalizePlacesMap, normalizeScopeId} from './entityLensHelpers.mjs';
import {evaluateLayerRule, normalizeColumnSecurityKey, normalizeRowSecurityKey} from './layerSecurity.mjs';
import {getNode} from './node.mjs';
import {evaluateAccess} from './security.mjs';

const VALID_CATEGORIES = new Set(['equipment', 'assignments', 'handbook', 'meetings', 'mentions', 'amo', 'policies', 'general']);

const CATEGORY_LABELS = Object.freeze({
 equipment: 'Utrustning',
 assignments: 'Uppdrag & Beläggning',
 amo: 'AMO & Arbetsmiljö',
 handbook: 'Kontorshandbok',
 policies: 'Policys',
 meetings: 'Möten',
 mentions: 'Omnämnanden',
 general: 'Övrigt'
});

function isHiddenObject(obj) {
 return (
  !obj ||
  typeof obj !== 'object' ||
  Boolean(obj.redacted || obj.invisible || obj.accessDenied || obj.visibility === 'redacted' || obj.visibility === 'invisible')
 );
}

function isPrivateForAudience(obj, audienceView) {
 if (!audienceView || !obj) return false;
 return obj.visibility === 'personal' || obj.visibility === 'private' || obj.visibilityPartition === 'private' || obj.confidentiality === 'circle_only';
}

function canTier(tier, doc, canSeeDepthTier, audienceView) {
 if (!tier) return true;
 if (audienceView && tier !== 'standard') return false;
 if (typeof canSeeDepthTier === 'function') return Boolean(canSeeDepthTier(tier, doc));
 return tier === 'standard';
}

function isSheetRuleAllowed(rule, doc, opts) {
 if (!rule || typeof rule !== 'object') return true;
 if (opts?.layerCtx) return Boolean(evaluateLayerRule(rule, opts.layerCtx));
 if (!canTier(rule.depthTier, doc, opts?.canSeeDepthTier, Boolean(opts?.audienceView))) return false;
 return !(rule.inheritParent === false || (Array.isArray(rule.rules) && rule.rules.length > 0) || (Array.isArray(rule.labels) && rule.labels.length > 0));
}

function redactedColumnsForSheet(sheet, doc = null, opts = {}) {
 const hidden = new Set(Array.isArray(sheet?.protectedColumns) ? sheet.protectedColumns : []);
 for (const [colKey, rule] of Object.entries(sheet?.columnSecurity || {})) {
  const idx = normalizeColumnSecurityKey(colKey);
  if (idx >= 0 && !isSheetRuleAllowed(rule, doc, opts)) hidden.add(idx);
 }
 for (const [key, cell] of Object.entries(sheet?.cells || {})) {
  const parsed = parseCellKey(key);
  if (!parsed || parsed.row !== 0) continue;
  if (!cell || typeof cell !== 'object' || cell.redacted || cell.invisible || cell.accessDenied) hidden.add(parsed.col);
 }
 return hidden;
}

function redactedRowsForSheet(sheet, doc = null, opts = {}) {
 const hidden = new Set(Array.isArray(sheet?.protectedRows) ? sheet.protectedRows : []);
 for (const [rowKey, rule] of Object.entries(sheet?.rowSecurity || {})) {
  const idx = normalizeRowSecurityKey(rowKey);
  if (idx >= 0 && !isSheetRuleAllowed(rule, doc, opts)) hidden.add(idx);
 }
 return hidden;
}

function extractSheetSnippets(doc, options = {}) {
 const {audienceView = false} = options || {};
 const snippets = [];
 for (const [sid, sh] of Object.entries(doc.sheets || {})) {
  if (isHiddenObject(sh)) continue;
  const sheetName = String(sh.name || sid);
  const hiddenCols = redactedColumnsForSheet(sh, doc, options);
  const hiddenRows = redactedRowsForSheet(sh, doc, options);
  for (const [key, cell] of Object.entries(sh.cells || {})) {
   if (!cell || typeof cell !== 'object' || cell.redacted || cell.invisible || cell.accessDenied) continue;
   if (doc.__unprojectedGraph && sh.cellSecurity?.[key]) continue;
   if (audienceView && sh.cellSecurity?.[key]?.audienceHidden) continue;
   if (sh.cellSecurity?.[key] && !isSheetRuleAllowed(sh.cellSecurity[key], doc, options)) continue;
   const parsed = parseCellKey(key);
   if (parsed && (hiddenCols.has(parsed.col) || hiddenRows.has(parsed.row))) continue;
   const text = typeof cell.raw === 'string' && cell.raw ? cell.raw : typeof cell.text === 'string' ? cell.text : '';
   if (!text || text.startsWith('#ÅTKOMST!')) continue;
   snippets.push({
    anchor: `${sheetName}!${key}`,
    field: key,
    text,
    sheetId: sid,
    sheetName,
    cellKey: key,
    col: parsed?.col,
    row: parsed?.row
   });
  }
 }
 return snippets;
}

/**
 * Extraherar skanningsbara textsnippets ur ett redan projicerat Concept Suite-dokument (`0 bytes` vid dolda/redacted delar).
 * Delas mellan `entityBacklinks.mjs` och `protocol/graphWhereUsed.mjs`.
 * @param {Record<string, unknown> | null | undefined} doc
 * @param {{ audienceView?: boolean, canSeeDepthTier?: ((tier: string, doc: Record<string, unknown>) => boolean) | null, isItemAllowed?: ((item: Record<string, unknown>, doc: Record<string, unknown>) => boolean) | null }} [options]
 * @returns {Array<{ anchor: string, field: string, text: string, depthTier?: string, sheetId?: string, sheetName?: string, cellKey?: string, col?: number, row?: number }>}
 */
export function extractProjectedDocumentSnippets(doc, options = {}) {
 const {audienceView = false, canSeeDepthTier = null, isItemAllowed = null} = options || {};
 const allowSubItem = item => (typeof isItemAllowed === 'function' ? Boolean(isItemAllowed(item, doc)) : true);
 if (isHiddenObject(doc) || isPrivateForAudience(doc, audienceView)) return [];
 if (!canTier(/** @type {string | undefined} */ (doc.depthTier), doc, canSeeDepthTier, audienceView)) return [];
 const snippets = [];
 const slides = Array.isArray(doc.slides) ? doc.slides : [];
 slides.forEach((s, idx) => {
  if (isHiddenObject(s) || !canTier(s.depthTier, doc, canSeeDepthTier, audienceView)) return;
  const anchor = `Slide #${idx + 1}: ${s.title || s.id}`;
  const sTier = s.depthTier || doc.depthTier;
  for (const field of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody']) {
   if (typeof s[field] === 'string' && s[field]) snippets.push({anchor, field, text: s[field], ...(sTier ? {depthTier: sTier} : {})});
  }
  if (!audienceView && !s.notesRedacted && typeof s.notes === 'string' && s.notes)
   snippets.push({anchor, field: 'notes', text: s.notes, ...(sTier ? {depthTier: sTier} : {})});
 });
 const pages = Array.isArray(doc.pages) ? doc.pages : doc.pages && typeof doc.pages === 'object' ? Object.values(doc.pages) : [];
 for (const p of pages) {
  if (isHiddenObject(p) || !canTier(p.depthTier, doc, canSeeDepthTier, audienceView)) continue;
  const pAnchor = String(p.title || p.id || '');
  for (const b of p.blocks || []) {
   if (isHiddenObject(b) || !canTier(b.depthTier, doc, canSeeDepthTier, audienceView)) continue;
   const bTier = b.depthTier || p.depthTier || doc.depthTier;
   const bText = [b.text, b.content, b.markdown].find(v => typeof v === 'string' && v);
   if (bText) snippets.push({anchor: pAnchor, field: String(b.id || 'block'), text: bText, ...(bTier ? {depthTier: bTier} : {})});
   for (const it of b.items || []) {
    if (!isHiddenObject(it) && typeof it.text === 'string' && it.text)
     snippets.push({anchor: pAnchor, field: String(b.id || 'list'), text: it.text, ...(bTier ? {depthTier: bTier} : {})});
   }
   for (const row of b.rows || []) {
    if (!Array.isArray(row)) continue;
    for (const cell of row) {
     if (typeof cell === 'string' && cell) snippets.push({anchor: pAnchor, field: String(b.id || 'table'), text: cell, ...(bTier ? {depthTier: bTier} : {})});
    }
   }
  }
 }
 for (const n of Object.values(doc.notes || {})) {
  if (isHiddenObject(n)) continue;
  const nAnchor = String(n.title || n.id || '');
  if (typeof n.text === 'string' && n.text) snippets.push({anchor: nAnchor, field: 'text', text: n.text});
  for (const it of n.items || []) {
   if (!isHiddenObject(it) && typeof it.text === 'string' && it.text) snippets.push({anchor: nAnchor, field: 'checklist', text: it.text});
  }
 }
 for (const nd of Object.values(doc.nodes || {})) {
  if (!isHiddenObject(nd) && typeof nd.text === 'string' && nd.text) snippets.push({anchor: String(nd.id || ''), field: 'text', text: nd.text});
 }
 if (doc.sheets && typeof doc.sheets === 'object') snippets.push(...extractSheetSnippets(doc, options));
 for (const bucket of [doc.milestones, doc.goals]) {
  if (!Array.isArray(bucket)) continue;
  for (const item of bucket) {
   if (isHiddenObject(item) || isPrivateForAudience(item, audienceView) || !canTier(item.depthTier, doc, canSeeDepthTier, audienceView) || !allowSubItem(item))
    continue;
   const txt = [item.text, item.summary, item.title].find(v => typeof v === 'string' && v);
   if (txt) snippets.push({anchor: String(item.title || item.id || 'Pulse'), field: 'text', text: txt});
  }
 }
 for (const msg of Array.isArray(doc.messages) ? doc.messages : []) {
  if (isHiddenObject(msg) || msg.deleted || isPrivateForAudience(msg, audienceView) || !allowSubItem(msg)) continue;
  const txt = typeof msg.text === 'string' && msg.text ? msg.text : typeof msg.body === 'string' ? msg.body : '';
  if (txt) snippets.push({anchor: String(msg.id || 'msg'), field: 'text', text: txt});
 }
 const objects = Array.isArray(doc.objects) ? doc.objects : doc.objects && typeof doc.objects === 'object' ? Object.values(doc.objects) : [];
 for (const obj of objects) {
  if (isHiddenObject(obj) || isPrivateForAudience(obj, audienceView) || !allowSubItem(obj)) continue;
  const txt = [obj.text, obj.summary, obj.title].find(v => typeof v === 'string' && v);
  if (txt) snippets.push({anchor: String(obj.title || obj.id || 'Source'), field: 'text', text: txt});
 }
 return snippets;
}

/**
 * Klassificerar backlink-kategori utifrån explicit slot/category eller svensk dokumenttitel.
 * @param {Record<string, unknown> | null | undefined} doc
 * @param {string} [sheetName]
 * @returns {import('../types/core.d.mts').EntityBacklinkCategory}
 */
export function classifyBacklinkCategory(doc, sheetName = '') {
 if (doc?.depthTier === 'elevated:amo') return 'amo';
 const explicit = String(doc?.category || doc?.slot || '').trim();
 if (VALID_CATEGORIES.has(explicit)) return /** @type {import('../types/core.d.mts').EntityBacklinkCategory} */ (explicit);
 const hay = `${doc?.title || ''} ${sheetName || ''}`.toLowerCase();
 if (/\bamo\b|arbetsmiljö|skyddsombud|tillbud|incident/i.test(hay)) return 'amo';
 if (/utrustning|inventarie|inventory|dator|laptop|skärm|passerkort|nyckel|hårdvara/i.test(hay)) return 'equipment';
 if (/bemanning|beläggning|uppdrag|allokering|tilldelning|assignment/i.test(hay)) return 'assignments';
 if (/handbok|intranät|introduktion|onboarding|rutin/i.test(hay)) return 'handbook';
 if (/policy|policys|riktlinje|regel/i.test(hay)) return 'policies';
 if (/möte|protokoll|agenda|retro|månadsmöte/i.test(hay)) return 'meetings';
 return 'mentions';
}

function buildSheetRowFields(sheet, rowIndex, matchedCol, doc = null, opts = {}) {
 if (!sheet || rowIndex === undefined || rowIndex === null || rowIndex <= 0) return [];
 const hiddenCols = redactedColumnsForSheet(sheet, doc, opts);
 const hiddenRows = redactedRowsForSheet(sheet, doc, opts);
 if (hiddenRows.has(rowIndex)) return [];
 const headers = new Map();
 const rowCells = [];
 for (const [key, cell] of Object.entries(sheet.cells || {})) {
  if (!cell || typeof cell !== 'object' || cell.redacted || cell.invisible || cell.accessDenied) continue;
  if (sheet.cellSecurity?.[key] && !isSheetRuleAllowed(sheet.cellSecurity[key], doc, opts)) continue;
  const parsed = parseCellKey(key);
  if (!parsed || hiddenCols.has(parsed.col) || hiddenRows.has(parsed.row)) continue;
  const val = String(cell.display ?? cell.value ?? cell.raw ?? '').trim();
  if (!val || val.startsWith('#ÅTKOMST!')) continue;
  if (parsed.row === 0) headers.set(parsed.col, val);
  else if (parsed.row === rowIndex) rowCells.push({col: parsed.col, key, val});
 }
 rowCells.sort((a, b) => a.col - b.col);
 const nonMatched = rowCells.filter(c => c.col !== matchedCol);
 const chosen = nonMatched.length > 0 ? nonMatched : rowCells;
 return chosen.map(c => ({label: headers.get(c.col) || colIndexToLabel(c.col), value: c.val, cellKey: c.key}));
}

function isDocAllowed(doc, baseCtx, circlesById, audienceView, resolver, viewer) {
 if (isHiddenObject(doc)) return false;
 if (doc.visibility === 'personal' || doc.visibility === 'private' || doc.visibilityPartition === 'private') {
  if (audienceView || !doc.ownerPrincipalId) return false;
  if (!resolver.matchesPerson(viewer, doc.ownerPrincipalId, {viewerPrincipalId: viewer})) return false;
 }
 if (doc.confidentiality === 'circle_only') {
  if (audienceView) return false;
  const cid = String(doc.circleId || doc.circleUuid || '');
  const circle = cid ? circlesById.get(cid) || circlesById.get(`circle:${cid}`) : null;
  const ok =
   doc.isMember === true ||
   circle?.isMember === true ||
   Boolean(circle?.memberIds?.some?.(m => resolver.matchesPerson(m, viewer, {viewerPrincipalId: viewer})));
  if (!ok) return false;
 }
 return canViewerSeeDepthTier(String(doc.depthTier || 'standard'), {
  ...baseCtx,
  ownerPrincipalId: doc.ownerPrincipalId || null,
  placeId: doc.placeId || doc.entityKey || null
 });
}

function resolveRefEntityKeys(ref, resolver, placesByToken) {
 const keys = [];
 if (ref.kind === 'entra') {
  const officeMatch = String(ref.expr || ref.raw || '').match(/^@?offices\.([A-Za-zÅÄÖåäö0-9_-]+)/i);
  if (officeMatch) {
   const pl = placesByToken.get(officeMatch[1].toLowerCase());
   if (pl) keys.push(pl.entityKey);
   return keys;
  }
  for (const cand of [ref.entraId, ref.handle, ref.expr]) {
   if (!cand) continue;
   const res = resolver.resolve(String(cand));
   if (res.ok) {
    keys.push(res.person.entityKey);
    break;
   }
  }
 } else if (ref.kind === 'place') {
  const raw = String(ref.placeId || '');
  const parsed = parseEntityKey(raw.startsWith('place:') ? raw : `place:${raw}`);
  if (parsed?.kind === 'place') keys.push(parsed.key);
 }
 return keys;
}

function collectGraphFallbackDoc(graph, nodeId, viewer, opts, audienceView) {
 const node = getNode(graph, nodeId);
 if (!node) return null;
 if (!evaluateAccess(graph, node.id, viewer, 'READ', opts).allowed) return null;
 const rawPayload = opts.partitionStore?.has?.(node.payloadRef) ? opts.partitionStore.get(node.payloadRef) : node.payload;
 if (!rawPayload || typeof rawPayload !== 'object') return null;
 let payload = rawPayload;
 if (Array.isArray(rawPayload.slides)) {
  const canNotes =
   !audienceView && (evaluateAccess(graph, node.id, viewer, 'WRITE', opts).allowed || evaluateAccess(graph, node.id, viewer, 'PRESENT', opts).allowed);
  if (!canNotes) payload = {...rawPayload, slides: rawPayload.slides.map(s => (s && typeof s === 'object' ? {...s, notes: ''} : s))};
 }
 const props = node.properties && typeof node.properties === 'object' ? node.properties : {};
 return {
  ...props,
  ...payload,
  __unprojectedGraph: true,
  id: node.id,
  title: node.title || payload.title || node.id,
  tool: node.appType || payload.kind || node.kind || 'whiteboard'
 };
}

function collectProjectedDocs(input, viewer, audienceView) {
 const docs = [];
 if (input.graph && typeof input.graph === 'object') {
  const nodeIds = Array.isArray(input.nodeIds) ? input.nodeIds : Object.keys(input.graph.nodes || {});
  const projOpts = {
   directory: input.directory || null,
   labelRegistry: input.labelRegistry || null,
   partitionStore: input.partitionStore || null,
   audienceView,
   stripSpeakerNotes: audienceView
  };
  const projectFn = typeof input.projectNode === 'function' ? input.projectNode : null;
  for (const nodeId of nodeIds) {
   if (!projectFn) {
    const doc = collectGraphFallbackDoc(input.graph, nodeId, viewer, projOpts, audienceView);
    if (doc) docs.push(doc);
    continue;
   }
   const projected = projectFn(input.graph, nodeId, viewer, projOpts);
   if (!projected || projected.redacted || !projected.payload || typeof projected.payload !== 'object') continue;
   const props = projected.properties && typeof projected.properties === 'object' ? projected.properties : {};
   docs.push({
    ...props,
    ...projected.payload,
    id: projected.id,
    title: projected.title || projected.payload.title || projected.id,
    tool: projected.appType || projected.payload.kind || projected.kind || 'whiteboard'
   });
  }
 }
 for (const d of Array.isArray(input.documents) ? input.documents : []) {
  if (d && typeof d === 'object') docs.push(d);
 }
 return docs;
}

/**
 * Bygger ett komplett, Zero-Leak-säkrat korsverktygs-index för Person & Plats tvärs över Concept-sviten.
 * @param {Record<string, unknown>} [input]
 * @returns {import('../types/core.d.mts').EntityBacklinkIndex}
 */
export function buildEntityBacklinkIndex(input = {}) {
 const startMs = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
 const viewer = String(input.viewerPrincipalId || '').trim();
 const audienceView = Boolean(input.audienceView);
 const resolver = /** @type {import('../types/core.d.mts').PersonIdentityResolver} */ (input.resolver) || createPersonIdentityResolver(input.people || []);
 const placesMap = normalizePlacesMap(input.places || []);
 const placesByToken = new Map();
 for (const pl of placesMap.values()) {
  for (const tok of [pl.id, pl.officeId, pl.title, pl.name, normalizeScopeId(pl.id)]) {
   if (tok) placesByToken.set(String(tok).toLowerCase(), pl);
  }
 }
 const circlesById = new Map();
 for (const c of Array.isArray(input.circles) ? input.circles : []) {
  if (!c || typeof c !== 'object') continue;
  for (const id of [c.id, c.uuid, c.entityKey]) {
   if (id) circlesById.set(String(id), c);
  }
 }
 const baseCtx = {viewerPrincipalId: viewer, directory: input.directory || null, resolver, audienceView};
 const canSeeTier = (tier, doc) => isDocAllowed({...doc, depthTier: tier}, baseCtx, circlesById, audienceView, resolver, viewer);
 const isItemAllowed = (item, doc) =>
  isDocAllowed(
   {...item, ownerPrincipalId: item?.ownerPrincipalId ?? doc?.ownerPrincipalId, placeId: item?.placeId ?? doc?.placeId},
   baseCtx,
   circlesById,
   audienceView,
   resolver,
   viewer
  );
 const byEntity = new Map();
 const seen = new Set();
 let totalVisibleBacklinks = 0;

 const pushItem = (entityKey, item) => {
  const sig = `${entityKey}|${item.docId}|${item.anchor}|${item.raw}`;
  if (seen.has(sig)) return;
  seen.add(sig);
  if (!byEntity.has(entityKey)) byEntity.set(entityKey, []);
  byEntity.get(entityKey).push(item);
  totalVisibleBacklinks += 1;
 };

 for (const doc of collectProjectedDocs(input, viewer, audienceView)) {
  if (!isDocAllowed(doc, baseCtx, circlesById, audienceView, resolver, viewer)) continue;
  const docId = String(doc.id || '');
  const tool = String(doc.tool || doc.kind || 'whiteboard');
  const title = String(doc.title || docId);
  const matchedExplicitPlace = new Set();
  const docOpts = {
   audienceView,
   canSeeDepthTier: canSeeTier,
   isItemAllowed,
   layerCtx: {
    ...baseCtx,
    placeId: doc.placeId ?? (doc.entityKey?.startsWith?.('place:') ? doc.entityKey.slice(6) : null),
    parentPlaceIds: Array.isArray(doc.parentPlaceIds) ? doc.parentPlaceIds : []
   }
  };
  for (const snip of extractProjectedDocumentSnippets(doc, docOpts)) {
   const refs = extractGraphRefs(snip.text);
   if (refs.length === 0) continue;
   const rowFields = snip.sheetId && doc.sheets?.[snip.sheetId] ? buildSheetRowFields(doc.sheets[snip.sheetId], snip.row, snip.col, doc, docOpts) : [];
   const category = classifyBacklinkCategory(doc, snip.sheetName || '');
   const depthTier = /** @type {import('../types/core.d.mts').EntityDepthTier} */ (
    snip.depthTier || doc.depthTier || (category === 'amo' ? 'elevated:amo' : category === 'assignments' ? 'elevated:manager' : 'standard')
   );
   const summary = rowFields.length > 0 ? rowFields.map(f => `${f.label}: ${f.value}`).join(' · ') : snip.text;
   const deepLink = snip.cellKey
    ? {tool, roomId: docId, sheetId: snip.sheetId, sheetName: snip.sheetName, cellKey: snip.cellKey, rowIndex: snip.row, anchor: snip.anchor}
    : {tool, roomId: docId, anchor: snip.anchor};
   for (const ref of refs) {
    for (const targetKey of resolveRefEntityKeys(ref, resolver, placesByToken)) {
     if (targetKey.startsWith('place:')) matchedExplicitPlace.add(targetKey);
     pushItem(targetKey, {
      id: `bl:${targetKey}:${docId}:${snip.anchor}`,
      entityKey: targetKey,
      category,
      depthTier,
      title,
      summary,
      tool,
      docId,
      anchor: snip.anchor,
      raw: ref.raw,
      ...(rowFields.length > 0 ? {rowFields} : {}),
      deepLink
     });
    }
   }
  }
  const explicitPlace = doc.entityKey?.startsWith?.('place:') ? doc.entityKey : doc.placeId ? `place:${normalizeScopeId(doc.placeId)}` : '';
  if (explicitPlace && (!doc.slot || doc.slot === 'general' || doc.slot === 'mentions') && !matchedExplicitPlace.has(explicitPlace)) {
   const parsedPl = parseEntityKey(explicitPlace);
   if (parsedPl?.kind === 'place') {
    const category = classifyBacklinkCategory(doc);
    pushItem(parsedPl.key, {
     id: `bl:${parsedPl.key}:${docId}:doc`,
     entityKey: parsedPl.key,
     category,
     depthTier: /** @type {import('../types/core.d.mts').EntityDepthTier} */ (doc.depthTier || 'standard'),
     title,
     summary: String(doc.summary || doc.description || title),
     tool,
     docId,
     anchor: title,
     raw: parsedPl.key,
     deepLink: {tool, roomId: docId, anchor: title}
    });
   }
  }
 }

 const endMs = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
 return {
  forEntity(rawKey) {
   const parsed = parseEntityKey(rawKey);
   let key = parsed?.key || null;
   if (parsed?.kind === 'person' && parsed.id === 'me' && viewer) {
    const me = resolver.resolve('person:me', {viewerPrincipalId: viewer});
    key = me.ok ? me.person.entityKey : null;
   }
   const items = key ? [...(byEntity.get(key) || [])] : [];
   const grouped = new Map();
   for (const it of items) {
    if (!grouped.has(it.category)) grouped.set(it.category, []);
    grouped.get(it.category).push(it);
   }
   const groups = [...grouped.entries()].map(([category, list]) => ({
    category: /** @type {import('../types/core.d.mts').EntityBacklinkCategory} */ (category),
    label: CATEGORY_LABELS[category] || category,
    items: list
   }));
   return {entityKey: /** @type {import('../types/core.d.mts').EntityKey} */ (key || rawKey), items, groups, totalCount: items.length};
  },
  summaryCountFor(rawKey) {
   return this.forEntity(rawKey).totalCount;
  },
  totalVisibleBacklinks,
  builtAt: new Date(typeof input.now === 'number' ? input.now : Date.now()).toISOString(),
  elapsedMs: Number((endMs - startMs).toFixed(3))
 };
}
