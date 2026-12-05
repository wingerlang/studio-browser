// Server-side zero-leak-projektion för Concept Core v2:
// Säkerställer att 0 bytes av skyddad data någonsin skickas till klienten vid
// varken `redacted` (innehållslös stub) eller `invisible` (helt strippad).
// Driver också säker sökning och "vad är delat med vem"-översikt.

import {anonymizeWorkbookInMemory, createPseudonymMapper} from '../ark/anonymize.mjs';
import {projectArkSheetForPrincipal} from '../ark/deps.mjs';
import {getChildren, getNode, resolveRefTarget} from './node.mjs';
import {evaluateAccess, expandPrincipalIds} from './security.mjs';

function scrubPayloadForDemo(value, mapper, depth = 0) {
 if (depth > 8 || value === null || value === undefined) return value;
 if (typeof value === 'string') return mapper.scrubText(value);
 if (Array.isArray(value)) return value.map(item => scrubPayloadForDemo(item, mapper, depth + 1));
 if (typeof value === 'object') {
  const out = {};
  for (const [k, v] of Object.entries(value)) {
   if (k === 'id' || k === 'kind' || k === 'appType' || k === 'type' || k === 'visibility' || k === 'targetNodeId') {
    out[k] = v;
   } else {
    out[k] = scrubPayloadForDemo(v, mapper, depth + 1);
   }
  }
  return out;
 }
 return value;
}

function buildRedactedStub(node, access) {
 return {
  id: node.id,
  kind: node.kind,
  appType: node.appType ?? null,
  redacted: true,
  labelHint: access.labels?.[0] ?? null
 };
}

/**
 * Projicerar en nod (och valfritt dess barn) för en specifik Principal.
 * @param {any} graph
 * @param {string} nodeId
 * @param {string} principalId
 * @param {{
 *  directory?: any,
 *  labelRegistry?: any,
 *  partitionStore?: any,
 *  includeChildren?: boolean,
 *  action?: 'READ' | 'WRITE' | 'SHARE' | 'PRESENT' | 'DECLASSIFY',
 *  demoAnonymize?: boolean,
 *  demoSeed?: string | null,
 *  cellSecurityBySheet?: Record<string, any> | null,
 *  declassifiedKeysBySheet?: Record<string, unknown> | null,
 *  stripSpeakerNotes?: boolean,
 *  _demoMapper?: { scrubText: (text: string) => string, mapPerson?: (orig: string) => string, mapEmail?: (orig: string, linked?: string | null) => string, mapEntity?: (kind: string, orig: string) => string } | null
 * }} [ctx]
 */
export function projectNodeForPrincipal(graph, nodeId, principalId, ctx = {}) {
 const {
  directory = null,
  labelRegistry = null,
  partitionStore = null,
  includeChildren = true,
  action = 'READ',
  demoAnonymize = false,
  demoSeed = null,
  cellSecurityBySheet = null,
  declassifiedKeysBySheet = null,
  stripSpeakerNotes = false,
  _demoMapper = null
 } = ctx;

 const node = getNode(graph, nodeId);
 if (!node) return null;

 const access = evaluateAccess(graph, node.id, principalId, action, {directory, labelRegistry});
 if (!access.allowed) {
  if (access.denyMode === 'invisible') {
   return null;
  }
  return buildRedactedStub(node, access);
 }

 const activeMapper = demoAnonymize ? _demoMapper || createPseudonymMapper(demoSeed || `core_demo_${graph.id || 'g'}`) : null;
 const childCtx = activeMapper ? {...ctx, _demoMapper: activeMapper} : ctx;

 let payload = partitionStore && partitionStore.has(node.payloadRef) ? partitionStore.get(node.payloadRef) : structuredClone(node.payload ?? null);

 const isArkPayload = (node.appType === 'ark' || payload?.kind === 'ark') && payload?.sheets && typeof payload.sheets === 'object';
 if (isArkPayload) {
  const nextSheets = {};
  let hasRestrictedCells = false;
  for (const [sheetId, sheet] of Object.entries(payload.sheets)) {
   const secMap = cellSecurityBySheet?.[sheetId] || sheet?.cellSecurity || {};
   const declassList = declassifiedKeysBySheet?.[sheetId] || sheet?.declassifiedKeys || [];
   const sheetProj = projectArkSheetForPrincipal(payload, sheetId, principalId, secMap, {
    directory,
    labelRegistry,
    declassifiedKeys: new Set(declassList),
    sheetAccessAllowed: true
   });
   if (
    Object.keys(secMap).length > 0 ||
    Object.keys(sheetProj.cells || {}).length !== Object.keys(sheet?.cells || {}).length ||
    Object.values(sheetProj.cells || {}).some(c => Boolean(c?.redacted))
   ) {
    hasRestrictedCells = true;
   }
   const nextSheet = {
    ...sheet,
    cells: sheetProj.cells,
    taintedKeys: sheetProj.taintedKeys
   };
   if ('cellHistory' in sheet) nextSheet.cellHistory = sheetProj.cellHistory;
   if ('cellSecurity' in sheet) nextSheet.cellSecurity = sheetProj.cellSecurity;
   if ('declassifiedKeys' in sheet) nextSheet.declassifiedKeys = sheetProj.declassifiedKeys;
   if ('scenarios' in sheetProj) nextSheet.scenarios = sheetProj.scenarios;
   if ('cellMeta' in sheet) nextSheet.cellMeta = sheetProj.cellMeta ?? {};
   if ('rowMeta' in sheet) nextSheet.rowMeta = sheetProj.rowMeta ?? {};
   nextSheets[sheetId] = nextSheet;
  }
  payload = {...payload, sheets: nextSheets};
  if (hasRestrictedCells || demoAnonymize) {
   delete payload.editLog;
   delete payload.proposals;
  }
  if (hasRestrictedCells) {
   delete payload.ruleTemplates;
  }
  if (demoAnonymize) {
   payload = anonymizeWorkbookInMemory(payload, {seed: demoSeed || `demo_${node.id}`});
  }
 }

 const isDeckPayload = (node.appType === 'deck' || payload?.kind === 'deck') && Array.isArray(payload?.slides);
 if (isDeckPayload) {
  const canSeeSpeakerNotes =
   !stripSpeakerNotes &&
   (evaluateAccess(graph, node.id, principalId, 'WRITE', {directory, labelRegistry}).allowed ||
    evaluateAccess(graph, node.id, principalId, 'PRESENT', {directory, labelRegistry}).allowed);
  if (!canSeeSpeakerNotes) {
   payload = {
    ...payload,
    slides: payload.slides.map(slide => (slide && typeof slide === 'object' ? {...slide, notes: ''} : slide))
   };
  }
 }

 const out = {
  id: node.id,
  kind: node.kind,
  appType: node.appType ?? null,
  parentId: node.parentId,
  collectionIds: [...node.collectionIds],
  tags: [...node.tags],
  title: node.title,
  properties: structuredClone(node.properties || {}),
  payload,
  provenance: structuredClone(node.provenance),
  securitySummary: {
   labels: [...access.labels],
   declassifiedAggregate: Boolean(node.security?.declassifiedAggregate)
  },
  pinned: Boolean(node.pinned),
  lastOpenedAt: node.lastOpenedAt ?? null,
  redacted: false
 };

 if (node.kind === 'ref' && node.ref) {
  out.ref = {
   targetNodeId: node.ref.targetNodeId,
   mode: node.ref.mode,
   ...(node.ref.subTargetId ? {subTargetId: node.ref.subTargetId} : {})
  };
  if (node.ref.mode === 'snapshot') {
   out.resolvedTarget = {
    mode: 'snapshot',
    snapshotData: activeMapper
     ? scrubPayloadForDemo(structuredClone(node.ref.snapshotData ?? null), activeMapper)
     : structuredClone(node.ref.snapshotData ?? null)
   };
  } else {
   const resolved = resolveRefTarget(graph, node.id);
   if (resolved.ok && resolved.target) {
    out.resolvedTarget = projectNodeForPrincipal(graph, resolved.target.id, principalId, {
     ...childCtx,
     includeChildren: false
    });
   } else {
    out.resolvedTarget = null;
   }
  }
 }

 if (includeChildren) {
  const projectedChildren = [];
  for (const child of getChildren(graph, node.id)) {
   const projChild = projectNodeForPrincipal(graph, child.id, principalId, childCtx);
   if (projChild !== null) {
    projectedChildren.push(projChild);
   }
  }
  out.children = projectedChildren;
  out.visibleChildCount = projectedChildren.length;
 }

 if (activeMapper) {
  out.title = activeMapper.scrubText(out.title);
  if (!isArkPayload && out.payload !== null) {
   out.payload = scrubPayloadForDemo(out.payload, activeMapper);
  }
  out.demoAnonymized = true;
 }

 return out;
}

/**
 * Söker i grafen enbart över projicerade/tillåtna noder och fält.
 * Redacted-stubbar och invisible-noder exkluderas helt så inga hemliga sökord kan gissas via träffar.
 * @param {any} graph
 * @param {string} query
 * @param {string} principalId
 * @param {{ directory?: any, labelRegistry?: any, partitionStore?: any }} [ctx]
 */
export function projectSearchResults(graph, query, principalId, ctx = {}) {
 const needle = String(query ?? '')
  .trim()
  .toLowerCase();
 const results = [];

 for (const node of graph.nodes.values()) {
  if (node.archived) continue;
  const projected = projectNodeForPrincipal(graph, node.id, principalId, {
   ...ctx,
   includeChildren: false
  });
  if (!projected || projected.redacted) continue;

  if (needle) {
   const hay = [
    projected.title,
    projected.appType || '',
    projected.kind,
    ...(projected.tags || []),
    ...(projected.collectionIds || []),
    JSON.stringify(projected.properties || {}),
    JSON.stringify(projected.payload || '')
   ]
    .join(' ')
    .toLowerCase();
   if (!hay.includes(needle)) continue;
  }

  results.push(projected);
 }

 return results;
}

/**
 * Bygger en blixtsnabb översikt över vad som delas med vem, strikt filtrerad på anroparens behörighet.
 * @param {any} graph
 * @param {string} principalId
 * @param {{ directory?: any, labelRegistry?: any }} [ctx]
 */
export function summarizeSharingOverview(graph, principalId, ctx = {}) {
 const {directory = null, labelRegistry = null} = ctx;
 const items = [];
 const byPrincipal = new Map();
 const byLabel = new Map();
 let externalGuestCount = 0;

 for (const node of graph.nodes.values()) {
  const access = evaluateAccess(graph, node.id, principalId, 'READ', {directory, labelRegistry});
  if (!access.allowed) continue;

  const rules = (node.security?.rules || []).map(r => ({
   principalId: r.principalId,
   effect: r.effect,
   actions: [...r.actions],
   kind: directory?.principals?.get(r.principalId)?.kind || (r.principalId.startsWith('g:') ? 'external_guest' : 'unknown')
  }));

  if (rules.length === 0 && access.labels.length === 0) continue;

  let hasExternal = false;
  for (const r of rules) {
   if (r.effect === 'ALLOW' && r.kind === 'external_guest') {
    hasExternal = true;
   }
   const entry = byPrincipal.get(r.principalId) || {principalId: r.principalId, kind: r.kind, nodeIds: []};
   if (!entry.nodeIds.includes(node.id)) entry.nodeIds.push(node.id);
   byPrincipal.set(r.principalId, entry);
  }
  if (hasExternal) externalGuestCount += 1;

  for (const lbl of access.labels) {
   byLabel.set(lbl, (byLabel.get(lbl) || 0) + 1);
  }

  items.push({
   nodeId: node.id,
   title: node.title,
   kind: node.kind,
   appType: node.appType ?? null,
   inheritParent: node.security?.inheritParent !== false,
   labels: [...access.labels],
   rules,
   sharedExternally: hasExternal,
   expandedPrincipalCount: new Set(rules.filter(r => r.effect === 'ALLOW').flatMap(r => [...expandPrincipalIds(directory, r.principalId)])).size
  });
 }

 return {
  items,
  byPrincipal: [...byPrincipal.values()],
  byLabel: Object.fromEntries(byLabel),
  externalGuestCount
 };
}

function renderMarkdownNode(proj, depth = 1) {
 if (!proj) return '';
 if (proj.redacted) {
  const hint = proj.labelHint ? `: ${proj.labelHint}` : '';
  return `> [🔒 Redacted${hint}]\n`;
 }
 const heading = '#'.repeat(Math.min(6, Math.max(1, depth)));
 const lines = [`${heading} ${proj.title || proj.id}`];
 if (proj.payload && typeof proj.payload === 'object') {
  if (typeof proj.payload.text === 'string' && proj.payload.text) {
   lines.push(proj.payload.text);
  } else if (typeof proj.payload.raw === 'string' && proj.payload.raw) {
   lines.push(proj.payload.raw);
  } else {
   lines.push(JSON.stringify(proj.payload));
  }
 } else if (typeof proj.payload === 'string' && proj.payload) {
  lines.push(proj.payload);
 }
 for (const child of proj.children || []) {
  const childMd = renderMarkdownNode(child, depth + 1);
  if (childMd) lines.push(childMd.trimEnd());
 }
 return `${lines.join('\n\n')}\n`;
}

/**
 * Säker export-projicering (JSON eller Markdown) utifrån betraktarens behörighet.
 * `redacted`-noder visas som `[🔒 Redacted]` med 0 bytes rådata och `invisible`-noder ger 0 tecken.
 */
export function projectExportTree(graph, rootId, principalId, {format = 'json', directory = null, labelRegistry = null, partitionStore = null} = {}) {
 const projected = projectNodeForPrincipal(graph, rootId, principalId, {
  directory,
  labelRegistry,
  partitionStore,
  includeChildren: true
 });

 if (format === 'markdown') {
  return projected ? renderMarkdownNode(projected, 1) : '';
 }
 return projected;
}
