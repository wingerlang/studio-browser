// Zero-Leak Query-DSL & WorkspaceIndex-brygga för Ctrl+K (commandPalette) & Magic Finder (T-1801, < 500 rader).
// Säkerställer att snabbhopp, live-vyer, genvägar & beslut drivs av `queryDsl` + `workspaceIndex` med `0 count-leak`.

import {executeQueryDsl, filterAccessibleItems, suggestDslCompletions} from '../core/queryDsl.mjs';
import {buildWorkspaceIndex} from '../core/workspaceIndex.mjs';
import {foldSv} from './commands.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v)).trim();

/**
 * Samlar strikt säkerhetskontext (`viewerPrincipalId`, `graph`, `directory`, `labelRegistry`, `audienceView`)
 * från `opts`, `contextOverrides`, `cmdCtx` och värdkomponent (`hostEl`).
 */
export function resolvePaletteSecurityContext({hostEl = null, cmdCtx = null, opts = null, contextOverrides = null} = {}) {
 const viewerPrincipalId = safeStr(
  opts?.viewerPrincipalId || contextOverrides?.viewerPrincipalId || cmdCtx?.viewerPrincipalId || hostEl?.me?.principalId || hostEl?.me?.id || ''
 );
 const audienceView = Boolean(
  opts?.audienceView ?? contextOverrides?.audienceView ?? cmdCtx?.audienceView ?? hostEl?.audienceView ?? hostEl?.presentWithAudienceView ?? false
 );
 return {
  viewerPrincipalId,
  audienceView,
  graph: opts?.graph || contextOverrides?.graph || cmdCtx?.graph || null,
  directory: opts?.directory || contextOverrides?.directory || cmdCtx?.directory || null,
  labelRegistry: opts?.labelRegistry || contextOverrides?.labelRegistry || cmdCtx?.labelRegistry || null,
  now: opts?.now ?? contextOverrides?.now ?? Date.now()
 };
}

/**
 * Konverterar en tillgänglig `WorkspaceIndex`-post till ett Magic Finder / `Ctrl+K`-objekt
 * (snabbhopp, live-vy, genväg eller beslut) med bevarad Zero-Leak-metadata.
 * @param {Record<string, any>} item
 */
export function indexItemToFinderItem(item) {
 if (!item || typeof item !== 'object' || item.redacted) return null;
 const itemType = safeStr(item.itemType || item.kind || 'facet').toLowerCase();
 const tool = safeStr(item.ref?.tool || item.appType || (itemType === 'beslut' ? 'notes' : 'notes')).toLowerCase();
 const roomId = safeStr(item.ref?.roomId || item.roomId || '');
 const nodeId = safeStr(item.nodeId || item.ref?.nodeId || '');
 const title = safeStr(item.title || 'Objekt');
 const isLiveView = itemType === 'view' || itemType === 'vy' || itemType === 'saved_lens' || Boolean(item.dsl && !roomId);
 const isDecision = itemType === 'beslut' || itemType === 'decision';
 const isGoal = itemType === 'mål' || itemType === 'mal' || itemType === 'goal';

 const kind = isLiveView ? 'live-view' : isDecision ? 'decision' : isGoal ? 'goal' : roomId || nodeId ? 'shortcut' : item.kind || 'note';
 const category = isLiveView || isDecision || isGoal ? 'all' : tool || 'data';
 const statusBadge = safeStr(item.status);
 const typeLabel = isLiveView ? '⚡ Live-vy' : isDecision ? '⚖ Beslut' : isGoal ? '🎯 Mål' : `🔗 ${tool || 'Koncept'}`;
 const subtitle = [typeLabel, statusBadge, safeStr(item.summary)].filter(Boolean).join(' · ');

 return {
  selectable: true,
  id: safeStr(item.id || `${kind}:${title}`),
  kind,
  category,
  itemType: item.itemType || kind,
  appType: item.appType || tool || null,
  title,
  text: safeStr(item.text || item.summary || title),
  subtitle,
  tags: Array.isArray(item.tags) ? [...item.tags] : [],
  collectionIds: Array.isArray(item.collectionIds) ? [...item.collectionIds] : [],
  visibilityPartition: item.visibilityPartition || 'office',
  ownerPrincipalId: item.ownerPrincipalId || null,
  participants: Array.isArray(item.participants) ? [...item.participants] : [],
  sharedWith: Array.isArray(item.sharedWith) ? [...item.sharedWith] : [],
  security: item.security || null,
  status: statusBadge,
  occurredAt: item.occurredAt || item.updatedAt || item.createdAt || null,
  sourceTool: tool,
  sourceRoomId: roomId,
  ...(roomId ? {roomId} : {}),
  sourceNodeId: nodeId,
  ...(nodeId ? {nodeId} : {}),
  sourceEntityId: safeStr(item.ref?.entityId || item.sourceObjectId || ''),
  ...(item.ref ? {ref: item.ref} : {}),
  ...(item.dsl ? {liveViewDsl: String(item.dsl)} : {}),
  ...(roomId || nodeId || item.dsl
   ? {
      shortcut: {
       targetTool: tool || 'notes',
       targetRoomId: roomId,
       nodeId,
       ...(item.dsl ? {dsl: String(item.dsl)} : {}),
       label: title
      }
     }
   : {}),
  children: []
 };
}

/**
 * Söker `workspaceIndex` (och ev. `savedLenses`) via `executeQueryDsl` med garanterad Zero-Leak (`0 count-leak`).
 * @param {Record<string, any> | Array<Record<string, any>>} workspaceInput
 * @param {string} [query]
 * @param {Record<string, any>} [ctx]
 */
export function queryWorkspaceForPalette(workspaceInput = {}, query = '', ctx = {}) {
 const wsObj = workspaceInput && !Array.isArray(workspaceInput) && typeof workspaceInput === 'object' ? workspaceInput : null;
 const secCtx = {
  viewerPrincipalId: safeStr(ctx.viewerPrincipalId ?? wsObj?.viewerPrincipalId),
  graph: ctx.graph || wsObj?.graph || null,
  directory: ctx.directory || wsObj?.directory || null,
  labelRegistry: ctx.labelRegistry || wsObj?.labelRegistry || null,
  audienceView: Boolean(ctx.audienceView ?? wsObj?.audienceView),
  now: ctx.now ?? wsObj?.now ?? Date.now()
 };
 let pool = [];
 if (Array.isArray(workspaceInput)) {
  pool = [...workspaceInput];
 } else if (workspaceInput && typeof workspaceInput === 'object') {
  if (Array.isArray(workspaceInput.items) && !workspaceInput.graph && !workspaceInput.sourceDocs && !workspaceInput.legacyRecords) {
   pool = [...workspaceInput.items];
  } else {
   pool = [...buildWorkspaceIndex({...workspaceInput, ...secCtx}).items];
  }
  if (Array.isArray(workspaceInput.savedLenses)) {
   for (const lens of workspaceInput.savedLenses) {
    if (!lens || typeof lens !== 'object') continue;
    pool.push({
     id: `lens:${safeStr(lens.id || lens.title || lens.dsl)}`,
     kind: 'saved_lens',
     itemType: 'view',
     appType: 'suite',
     title: safeStr(lens.title || lens.name || lens.dsl),
     summary: safeStr(lens.dsl),
     text: `${safeStr(lens.title)} ${safeStr(lens.dsl)}`,
     dsl: safeStr(lens.dsl),
     tags: Array.isArray(lens.tags) ? lens.tags : [],
     visibilityPartition: lens.visibilityPartition || 'office',
     ownerPrincipalId: lens.ownerPrincipalId || null,
     security: lens.security || null,
     status: 'gällande'
    });
   }
  }
 }

 const q = safeStr(query);
 const wrappedPool = pool.map(it => ({
  ...it,
  _haystack:
   `${safeStr(it.title)} ${safeStr(it.summary)} ${safeStr(it.text)} ${foldSv(`${safeStr(it.title)} ${safeStr(it.summary)}`)} ${(it.tags || []).join(' ')}`.toLowerCase()
 }));
 const res = executeQueryDsl(wrappedPool, q, secCtx);
 const mapped = res.items.map(indexItemToFinderItem).filter(Boolean);
 const category = safeStr(ctx.category || 'all');
 const byCategory = category === 'all' ? mapped : mapped.filter(it => it.category === category);
 const suggestions = suggestDslCompletions(pool, q, {...secCtx, limit: ctx.limit || 12});

 return {
  items: byCategory,
  rawItems: res.items,
  translated: res.translated || null,
  totalCount: byCategory.length,
  count: res.goal ? res.count : byCategory.length,
  goal: res.goal,
  groups: res.groups,
  suggestions,
  elapsedMs: res.elapsedMs
 };
}

/**
 * Hämtar Zero-Leak arbetsplatssvar från `POST /api/workspace/query` för Ctrl+K / Magic Finder.
 */
export async function fetchRemoteWorkspacePaletteQuery(apiBase, query = '', {audienceView = false, headers = {}} = {}) {
 if (!apiBase) return null;
 try {
  const res = await fetch(`${String(apiBase).replace(/\/$/, '')}/api/workspace/query`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: {'content-type': 'application/json', Accept: 'application/json', ...headers},
   body: JSON.stringify({dsl: String(query || ''), audienceView: Boolean(audienceView)})
  });
  if (!res.ok) return null;
  const data = await res.json();
  const safe = filterAccessibleItems(Array.isArray(data?.items) ? data.items : [], {audienceView});
  return {
   items: safe.accessible.map(indexItemToFinderItem).filter(Boolean),
   totalCount: Number(data?.totalCount ?? safe.accessible.length),
   count: Number(data?.count ?? safe.accessible.length),
   goal: data?.goal || null
  };
 } catch {
  return null;
 }
}
