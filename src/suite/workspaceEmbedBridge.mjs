// Enhetlig Zero-Leak inbäddningsbrygga för {{mål:...}} & {{vy:...}} över Deck, Notes, Board, Ark & Mindmap (T-1801, < 500 rader).
// Garanterar `maxEmbedDepth = 1`, `visitedIds`-cykelvakt och 0 count-leak. Ren ESM utan `.innerHTML =`.

import {evaluateGoal} from '../core/goals.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';
import {buildWorkspaceIndex} from '../core/workspaceIndex.mjs';
import {getConceptToolMeta, normalizeToolId} from './conceptDocumentCatalog.mjs';
import {scanConceptTokens} from './liveWidgetRegistry.mjs';
import {computeGoalDisplay, computeViewDisplay, parseGoalToken, parseViewToken} from './liveWidgetWorkspace.mjs';
import {mountToolAddonHost} from './toolAddonHost.mjs';

export const MAX_WORKSPACE_EMBED_DEPTH = 1;

const safeStr = v => (v === null || v === undefined ? '' : String(v)).trim();

function collectPoolItems(source, secCtx) {
 if (!source) return [];
 if (Array.isArray(source)) return source;
 if (typeof source === 'function') {
  try {
   return collectPoolItems(source(secCtx), secCtx);
  } catch {
   return [];
  }
 }
 if (typeof source === 'object') {
  if (Array.isArray(source.items) && !source.graph && !source.sourceDocs && !source.legacyRecords) return source.items;
  return buildWorkspaceIndex({...source, ...secCtx}).items;
 }
 return [];
}

function resolveNestedTokensPreview(rawText, nextCtx) {
 if (!rawText.includes('{{')) return rawText;
 let out = '';
 let lastIdx = 0;
 for (const tok of scanConceptTokens(rawText)) {
  if (tok.start > lastIdx) out += rawText.slice(lastIdx, tok.start);
  const nestedView = parseViewToken(tok.raw);
  if (nestedView) out += computeViewDisplay(nestedView, nextCtx).display;
  else out += tok.raw;
  lastIdx = tok.end;
 }
 if (lastIdx < rawText.length) out += rawText.slice(lastIdx);
 return out;
}

function collectFallbackItemsFromDoc(doc, host) {
 const out = [];
 if (Array.isArray(host?._graphCatalog?.items)) {
  for (const it of host._graphCatalog.items) {
   if (!it || typeof it !== 'object') continue;
   out.push({
    id: safeStr(it.id || it.roomId),
    title: safeStr(it.title || it.label),
    itemType: safeStr(it.kind || it.tool || 'koncept'),
    appType: safeStr(it.tool || ''),
    tags: Array.isArray(it.tags) ? it.tags : [],
    visibilityPartition: it.visibilityPartition || 'office',
    status: safeStr(it.status || 'gällande')
   });
  }
 }
 if (Array.isArray(doc?.workspaceItems)) out.push(...doc.workspaceItems);
 return out;
}

/**
 * Skapar en säker `roomContext` med `resolveGoal`, `resolveView`, `maxEmbedDepth = 1` och `visitedIds`-cykelvakt
 * för Deck, Notes, Board, Ark och Mindmap.
 * @param {Record<string, unknown> & { doc?: Record<string, unknown> | null, viewerPrincipalId?: string, actorId?: string, audienceView?: boolean, embedDepth?: number, visitedIds?: Set<string> | string[], trackDocCycle?: boolean, graph?: unknown, directory?: unknown, labelRegistry?: unknown, now?: string | number, scopeId?: string, workspace?: unknown, attendanceStore?: unknown, entraPeople?: unknown, resolveGoal?: (dsl: string, parsed?: unknown) => Record<string, unknown>, resolveView?: (dsl: string, nextCtx?: Record<string, unknown>) => Record<string, unknown>, onlineCount?: number }} [baseCtx]
 * @param {(Record<string, unknown> & { doc?: Record<string, unknown> | null, me?: { id?: string, principalId?: string } | null, audienceView?: boolean, presentWithAudienceView?: boolean, workspaceGraph?: unknown, workspaceDirectory?: unknown, workspaceLabelRegistry?: unknown, workspace?: unknown, getWorkspaceItems?: () => unknown, attendanceStore?: unknown, entraPeople?: unknown }) | null} [host]
 */
export function buildWorkspaceEmbedContext(baseCtx = {}, host = null) {
 const doc = /** @type {(Record<string, unknown> & { id?: string, liveWidgets?: Record<string, unknown>, audienceView?: boolean }) | null} */ (
  baseCtx.doc || host?.doc || null
 );
 const viewerPrincipalId = safeStr(baseCtx.viewerPrincipalId || baseCtx.actorId || host?.me?.principalId || host?.me?.id || '');
 const audienceView = Boolean(baseCtx.audienceView ?? host?.audienceView ?? doc?.audienceView ?? host?.presentWithAudienceView ?? false);
 const maxEmbedDepth = MAX_WORKSPACE_EMBED_DEPTH;
 const embedDepth = Math.max(0, Number(baseCtx.embedDepth || 0));
 const initialVisited = baseCtx.visitedIds instanceof Set ? [...baseCtx.visitedIds] : Array.isArray(baseCtx.visitedIds) ? baseCtx.visitedIds : [];
 const visitedIds = new Set(initialVisited.map(String).filter(Boolean));
 if (doc?.id && baseCtx.trackDocCycle) visitedIds.add(String(doc.id));

 const secCtx = {
  viewerPrincipalId,
  graph: baseCtx.graph || host?.workspaceGraph || null,
  directory: baseCtx.directory || host?.workspaceDirectory || null,
  labelRegistry: baseCtx.labelRegistry || host?.workspaceLabelRegistry || null,
  audienceView,
  now: /** @type {string | number} */ (baseCtx.now ?? Date.now())
 };

 const readPool = () => {
  const explicit = baseCtx.workspace ?? host?.workspace ?? (typeof host?.getWorkspaceItems === 'function' ? host.getWorkspaceItems() : null);
  const items = collectPoolItems(explicit, secCtx);
  if (items.length > 0) return items;
  return collectFallbackItemsFromDoc(doc, host);
 };

 const resolveGoal = (dsl, parsed = null) => {
  if (typeof baseCtx.resolveGoal === 'function') return baseCtx.resolveGoal(dsl, parsed);
  const pool = readPool();
  const res = evaluateGoal({id: parsed?.id || 'goal_embed', dsl: safeStr(dsl)}, pool, {
   ...secCtx,
   attendanceStore: baseCtx.attendanceStore || host?.attendanceStore || null,
   entraPeople: baseCtx.entraPeople || host?.entraPeople || []
  });
  return {
   current: res.current,
   target: res.target,
   unit: res.unit,
   percent: res.pct,
   uniqueParticipants: res.uniqueParticipants,
   summaryText: res.summaryText,
   blocked: res.blocked,
   allowed: res.allowed
  };
 };

 const resolveView = (dsl, nextCtx = {}) => {
  if (typeof baseCtx.resolveView === 'function') return baseCtx.resolveView(dsl, nextCtx);
  const depth = Number(nextCtx?.embedDepth || 0);
  if (depth > maxEmbedDepth) {
   return {blocked: true, reason: 'max-depth', items: [], count: 0, title: 'Vy (max inbäddningsdjup)'};
  }
  const pool = readPool();
  const dslRes = executeQueryDsl(pool, safeStr(dsl), secCtx);
  const items = dslRes.items.map(it => {
   const rawText = safeStr(it.text || it.summary || it.title);
   const previewText = resolveNestedTokensPreview(rawText, nextCtx);
   return {
    id: it.id,
    title: safeStr(it.title || 'Objekt'),
    itemType: it.itemType || it.kind || 'facet',
    status: safeStr(it.status),
    text: previewText,
    ...(it.occurredAt ? {occurredAt: it.occurredAt} : {})
   };
  });
  return {
   blocked: false,
   items,
   count: dslRes.count,
   totalCount: dslRes.totalCount,
   title: dslRes.view ? `${dslRes.view}` : safeStr(dsl) || 'Smart vy'
  };
 };

 return {
  ...baseCtx,
  doc,
  viewerPrincipalId,
  audienceView,
  embedDepth,
  maxEmbedDepth,
  visitedIds,
  resolveGoal,
  resolveView
 };
}

/**
 * Evaluerar en fristående `{{mål:...}}`- eller `{{vy:...}}`-token deterministiskt med `maxEmbedDepth = 1` + `visitedIds` + Zero-Leak.
 * @param {string} rawToken
 * @param {Parameters<typeof buildWorkspaceEmbedContext>[0]} [ctx]
 * @param {Parameters<typeof buildWorkspaceEmbedContext>[1]} [host]
 */
export function evaluateWorkspaceEmbedToken(rawToken, ctx = {}, host = null) {
 const embedCtx = buildWorkspaceEmbedContext(ctx, host);
 const scopeId = safeStr(ctx.scopeId || embedCtx.doc?.id || '');
 const viewParsed = parseViewToken(rawToken, {scopeId});
 if (viewParsed) {
  const d = computeViewDisplay(viewParsed, embedCtx);
  return {kind: 'view', id: viewParsed.id, ...d};
 }
 const goalParsed = parseGoalToken(rawToken, {scopeId});
 if (goalParsed) {
  const state = embedCtx.doc?.liveWidgets?.[goalParsed.id] || null;
  const d = computeGoalDisplay(goalParsed, state, embedCtx);
  return {kind: 'goal', id: goalParsed.id, blocked: false, ...d};
 }
 return null;
}

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'disabled') /** @type {HTMLButtonElement} */ (node).disabled = Boolean(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child !== null && child !== undefined && child !== false) {
   node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
  }
 }
 return node;
}

function renderArkPreviewSummary(doc, embeddedDoc, onDispatchOp, canEdit) {
 const sheets = embeddedDoc?.sheets && typeof embeddedDoc.sheets === 'object' ? Object.values(embeddedDoc.sheets) : [];
 const sheet = /** @type {{ id?: string, title?: string, cells?: Record<string, { raw?: string, value?: unknown }> } | null} */ (sheets[0] || null);
 const entries = sheet?.cells ? Object.entries(sheet.cells).slice(0, 8) : [];
 if (entries.length === 0) {
  return el(doc, 'div', {class: 'web-empty', text: 'Tomt Ark — använd verktygs-addons ovan för att lägga till rader, kolumner eller formler.'});
 }
 return el(
  doc,
  'div',
  {class: 'web-ark-grid', style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;padding:6px 0'},
  entries.map(([key, cell]) => {
   const valText = String(cell?.value ?? cell?.raw ?? '');
   return el(doc, 'button', {
    type: 'button',
    class: 'cta-btn',
    disabled: !canEdit,
    'data-web-ark-cell': key,
    title: cell?.raw ? `${key}: ${cell.raw}` : key,
    text: `${key}: ${valText}`
   });
  })
 );
}

/**
 * Monterar en enhetlig, Zero-Leak inbäddad redigeringsram (t.ex. Ark inuti Notes eller Board)
 * som återanvänder `toolAddonHost` på surface `'embeddedBar'` med `maxEmbedDepth = 1` och cykelvakt.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{
 *  embeddedTool?: string,
 *  hostTool?: string,
 *  documentId?: string,
 *  title?: string,
 *  doc?: Record<string, unknown> | null,
 *  hostDoc?: Record<string, unknown> | null,
 *  embedDepth?: number,
 *  visitedIds?: Set<string> | string[],
 *  canView?: boolean,
 *  canEdit?: boolean,
 *  audienceView?: boolean,
 *  capabilities?: ReadonlyArray<string>,
 *  activeAddonIds?: ReadonlyArray<string>,
 *  themeMode?: 'dark' | 'light',
 *  registry?: import('../types/suite.d.mts').ConceptToolAddonHostOptions['registry'],
 *  dispatchOp?: ((op: Record<string, unknown>) => unknown | Promise<unknown>) | null,
 *  onOpenFull?: ((documentId: string, tool: string) => void) | null,
 *  toast?: ((msg: string) => void) | null
 * }} [opts]
 */
export function mountEmbeddedToolSurface(mountEl, opts = {}) {
 const doc = mountEl?.ownerDocument || globalThis.document;
 const embeddedTool = normalizeToolId(opts.embeddedTool || 'ark');
 const hostTool = normalizeToolId(opts.hostTool || 'notes');
 const documentId = safeStr(opts.documentId || opts.doc?.id || '');
 const nextDepth = Math.max(0, Number(opts.embedDepth || 0)) + 1;
 const visited =
  opts.visitedIds instanceof Set ? new Set([...opts.visitedIds].map(String)) : new Set(Array.isArray(opts.visitedIds) ? opts.visitedIds.map(String) : []);
 const cycleBlocked = Boolean(documentId && visited.has(documentId));
 const depthBlocked = nextDepth > MAX_WORKSPACE_EMBED_DEPTH;
 const accessBlocked = opts.canView === false;
 const meta = getConceptToolMeta(embeddedTool);

 if (!mountEl || !doc) return {update: () => {}, getAddonHost: () => null, destroy: () => {}};

 if (cycleBlocked || depthBlocked || accessBlocked) {
  const reason = accessBlocked
   ? 'Behörighet saknas för det inbäddade dokumentet.'
   : cycleBlocked
     ? 'Inbäddningscykel stoppad.'
     : 'Max inbäddningsdjup (1) uppnått.';
  mountEl.replaceChildren(el(doc, 'div', {class: 'web-embed-blocked', 'data-web-blocked': 'true', text: `🛡️ ${meta.name}: ${reason}`}));
  return {update: () => {}, getAddonHost: () => null, destroy: () => mountEl.replaceChildren?.()};
 }

 const state = {
  doc: opts.doc || null,
  canEdit: opts.canEdit !== false,
  audienceView: Boolean(opts.audienceView),
  themeMode: /** @type {'dark' | 'light'} */ (opts.themeMode === 'light' ? 'light' : 'dark'),
  activeAddonIds: opts.activeAddonIds
 };

 const addonMount = el(doc, 'div', {class: 'web-addon-bar'});
 const bodyMount = el(doc, 'div', {class: 'web-embed-body'});
 const titleEl = el(doc, 'strong', {text: `${meta.icon} ${safeStr(opts.title || opts.doc?.title || meta.fullLabel)}`});
 const openBtn =
  documentId && typeof opts.onOpenFull === 'function'
   ? el(doc, 'button', {type: 'button', class: 'cta-btn', 'data-web-open-full': documentId, text: 'Öppna helt ↗'})
   : null;
 openBtn?.addEventListener?.('click', () => opts.onOpenFull?.(documentId, embeddedTool));

 const frame = el(doc, 'div', {class: 'web-embed-frame', 'data-web-tool': embeddedTool, 'data-web-host': hostTool, 'data-web-doc-id': documentId}, [
  el(doc, 'div', {class: 'web-embed-head', style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap'}, [
   titleEl,
   el(doc, 'span', {class: 'cta-empty', text: `Inbäddad i ${getConceptToolMeta(hostTool).name}`}),
   openBtn
  ]),
  addonMount,
  bodyMount
 ]);

 const addonHost = mountToolAddonHost(addonMount, {
  tool: embeddedTool,
  hostTool,
  documentId,
  embedded: true,
  surface: 'embeddedBar',
  canEdit: state.canEdit,
  audienceView: state.audienceView,
  capabilities: opts.capabilities || [],
  themeMode: state.themeMode,
  doc: state.doc,
  activeAddonIds: state.activeAddonIds,
  allowPickAddons: true,
  registry: opts.registry || null,
  dispatchOp: opts.dispatchOp || null,
  toast: opts.toast || null
 });

 function renderBody() {
  if (embeddedTool === 'ark') {
   bodyMount.replaceChildren(renderArkPreviewSummary(doc, state.doc, opts.dispatchOp, state.canEdit));
  } else {
   bodyMount.replaceChildren(el(doc, 'div', {class: 'cta-empty', text: `${meta.fullLabel} (${documentId || 'utkast'})`}));
  }
 }

 mountEl.replaceChildren(frame);
 renderBody();

 return {
  update(patch = {}) {
   Object.assign(state, patch);
   addonHost.update({
    doc: state.doc,
    canEdit: state.canEdit,
    audienceView: state.audienceView,
    themeMode: state.themeMode,
    ...(Array.isArray(patch.activeAddonIds) ? {activeAddonIds: patch.activeAddonIds} : {})
   });
   renderBody();
  },
  getAddonHost: () => addonHost,
  destroy() {
   addonHost.destroy();
   mountEl.replaceChildren?.();
  }
 };
}
