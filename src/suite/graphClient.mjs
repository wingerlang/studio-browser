// Klientbaserad Concept Graph-motor med pluggbar provider (`setGraphProvider`),
// live Space-källor (`studio-query-sources`) och automatisk lokal/mock-fallback.

import {buildGraphCatalog, evaluateGraphExpression, resolveGraphText} from '../protocol/graph.mjs';
import {formatStableArkRef} from '../protocol/graphRefs.mjs';
import {ENTRA_SOURCE_ID, buildEntraDeltaOps, createEntraSourceState} from '../source/connectors/entraConnector.mjs';
import {buildSampleCatalogEntries} from '../source/connectors/sampleConnector.mjs';
import {applySourceOp} from '../source/model.mjs';
import {toolShortName} from './brand.mjs';

let customProvider = null;
let catalogCache = {at: 0, server: '', data: null};

/** Registrera en värdapp-specifik Graph-provider (t.ex. C3-adapter eller mock) eller null för standard. */
export function setGraphProvider(provider) {
 customProvider = provider && typeof provider === 'object' ? provider : null;
 catalogCache = {at: 0, server: '', data: null};
}

/** Returnerar aktuell registrerad Graph-provider, eller null. */
export function getGraphProvider() {
 return customProvider;
}

/** Tömmer den cachade katalogen (t.ex. när rum, flikar eller användare uppdateras). */
export function clearGraphCatalogCache() {
 catalogCache = {at: 0, server: '', data: null};
}

/** Samlar in live-dokument från öppna flikar i Space via `studio-query-sources`-eventet. */
export function queryLiveSpaceDocs(hostEl) {
 const docs = [];
 if (typeof hostEl?.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
  hostEl.dispatchEvent(
   new CustomEvent('studio-query-sources', {
    bubbles: true,
    composed: true,
    detail: {docs}
   })
  );
 }
 return docs;
}

/** Bygger sökbara `/link`-poster från rum och öppna Space-flikar deduplicerade på rums-ID. */
export function buildRoomLinkEntries(rooms = [], liveDocs = []) {
 const byId = new Map();
 const upsert = (raw, live) => {
  const roomId = String(raw?.roomId || raw?.uuid || raw?.id || '').trim();
  if (!roomId) return;
  const prev = byId.get(roomId);
  const tool = String(raw?.tool || prev?.tool || 'notes').trim();
  const toolLabel = toolShortName(tool) || tool;
  const title = String(raw?.title || prev?.title || toolLabel).trim() || toolLabel;
  const url = String(raw?.url || prev?.url || '').trim();
  const isLive = Boolean(live || prev?.live);
  byId.set(roomId, {
   kind: 'room-link',
   id: roomId,
   tool,
   title,
   url,
   live: isLive,
   label: `/${toolLabel} · ${title}`,
   insertText: `[[link:${tool}:${roomId}|${title}]]`,
   detail: isLive ? `Öppen flik · ${toolLabel}` : toolLabel
  });
 };
 for (const r of Array.isArray(rooms) ? rooms : []) upsert(r, false);
 for (const d of Array.isArray(liveDocs) ? liveDocs : []) upsert(d, true);
 return [...byId.values()];
}

function buildEntraDocFromUsers(users = []) {
 let state = createEntraSourceState({id: ENTRA_SOURCE_ID, title: 'Organisation'});
 const list = Array.isArray(users) ? users : [];
 if (list.length === 0) return state;
 const built = buildEntraDeltaOps(list, {sourceId: ENTRA_SOURCE_ID, currentState: state});
 const sysActor = {id: 'sys', name: 'System', role: 'admin'};
 for (const op of built.ops) {
  const res = applySourceOp(state, op, sysActor);
  if (res?.ok && res.state) state = res.state;
 }
 return state;
}

/**
 * Skapar en lokal/in-memory Graph-provider driven direkt av `protocol/graph.mjs`.
 * Fungerar helt i webbläsaren utan server-databas.
 */
export function createLocalGraphProvider({
 users = [],
 rooms = [],
 constants = [],
 streams = [],
 media = [],
 extraRanges = [],
 getDocs = null,
 actor = {id: 'local', role: 'member', via: 'host'}
} = {}) {
 const entraDoc = buildEntraDocFromUsers(users);
 const mediaEntries = (Array.isArray(media) ? media : [])
  .map(m => ({
   kind: 'media-image',
   id: String(m.uuid || m.id || ''),
   title: String(m.title || m.original_name || 'Bild'),
   url: String(m.url || (m.uuid ? `/m/${encodeURIComponent(m.uuid)}` : '')),
   category: String(m.category || ''),
   tags: Array.isArray(m.tags) ? m.tags : [],
   label: String(m.title || m.original_name || 'Bild'),
   detail: String(m.category || 'Bildbank')
  }))
  .filter(m => m.url);

 const resolveRecords = (queryDocs = []) => {
  const map = new Map();
  const addDoc = d => {
   if (!d) return;
   const state = d.state || d.doc || d;
   const id = String(d.id || d.roomId || state?.id || '').trim();
   if (!id || !state || typeof state !== 'object') return;
   map.set(id, {
    id,
    state,
    access: d.access || {mode: 'public'}
   });
  };
  for (const d of (typeof getDocs === 'function' ? getDocs() : null) || []) addDoc(d);
  for (const d of Array.isArray(queryDocs) ? queryDocs : []) addDoc(d);
  map.set(ENTRA_SOURCE_ID, {
   id: ENTRA_SOURCE_ID,
   state: entraDoc,
   access: {mode: 'org'}
  });
  return [...map.values()];
 };

 return {
  getCatalog({queryDocs = []} = {}) {
   const records = resolveRecords(queryDocs);
   const base = buildGraphCatalog(records, constants, {actor, entraDoc, streams});
   const guest = Boolean(actor && (actor.isGuest || actor.role === 'guest'));
   const mergedRanges = [...(base.ranges || [])];
   const seenRangeKeys = new Set(mergedRanges.map(r => `${r.docId}:${r.rangeId || r.label}`));
   for (const rawEr of Array.isArray(extraRanges) ? extraRanges : []) {
    if (!rawEr || typeof rawEr !== 'object') continue;
    if (guest && (rawEr.visibility || 'org') !== 'public-approved') continue;
    const key = `${rawEr.docId || ''}:${rawEr.rangeId || rawEr.label || ''}`;
    if (seenRangeKeys.has(key)) continue;
    seenRangeKeys.add(key);
    mergedRanges.push({
     ...rawEr,
     kind: 'ark-range',
     insertText:
      rawEr.insertText ||
      formatStableArkRef({
       docId: rawEr.docId || '',
       rangeId: rawEr.rangeId || '',
       docTitle: rawEr.docTitle || 'Ark',
       rangeName: rawEr.rangeName || 'område'
      })
    });
   }
   return {
    ...base,
    ranges: mergedRanges,
    links: buildRoomLinkEntries(rooms, queryDocs),
    media: mediaEntries
   };
  },
  getMedia() {
   return {items: mediaEntries};
  },
  evalExpr(expr, {queryDocs = []} = {}) {
   const records = resolveRecords(queryDocs);
   return evaluateGraphExpression(String(expr || ''), {
    docsList: records,
    constants,
    streams,
    extraRanges,
    actor,
    entraDoc
   });
  },
  resolveText(text, {queryDocs = []} = {}) {
   const records = resolveRecords(queryDocs);
   return resolveGraphText(String(text || ''), {
    docsList: records,
    constants,
    streams,
    extraRanges,
    actor,
    entraDoc
   });
  }
 };
}

/** Skapar en färdig mockad Graph-provider med svenska exempelpersoner, kontor och konstanter. */
export function createMockGraphProvider(overrides = {}) {
 const defaultUsers = [
  {
   id: 'u_anna',
   displayName: 'Anna Lind',
   mail: 'anna.lind@example.com',
   officeLocation: 'Malmö',
   jobTitle: 'UX Designer',
   department: 'Design',
   kc: 'roger.berg@example.com'
  },
  {
   id: 'u_roger',
   displayName: 'Roger Berg',
   mail: 'roger.berg@example.com',
   officeLocation: 'Malmö',
   jobTitle: 'Kontorschef',
   department: 'Ledning',
   roles: ['KC']
  },
  {
   id: 'u_sara',
   displayName: 'Sara Holm',
   mail: 'sara.holm@example.com',
   officeLocation: 'Stockholm',
   jobTitle: 'Tech Lead',
   department: 'Engineering',
   manager: 'erik.nystrom@example.com'
  },
  {
   id: 'u_erik',
   displayName: 'Erik Nyström',
   mail: 'erik.nystrom@example.com',
   officeLocation: 'Stockholm',
   jobTitle: 'Affärsansvarig',
   department: 'Sälj',
   roles: ['CS']
  }
 ];
 const defaultConstants = [
  {id: 'k_moms', key: 'moms', value: 25, unit: '%', label: 'Standardmoms', visibility: 'public-approved'},
  {id: 'k_timpris', key: 'timpris', value: 1250, unit: 'SEK', label: 'Riktpris per timme', visibility: 'org'},
  {id: 'k_bolag', key: 'bolag', value: 'Exempel AB', unit: '', label: 'Bolagsnamn', visibility: 'public-approved'}
 ];
 return createLocalGraphProvider({
  users: overrides.users ?? defaultUsers,
  rooms: overrides.rooms ?? [],
  constants: overrides.constants ?? defaultConstants,
  getDocs: overrides.getDocs ?? null,
  actor: overrides.actor ?? {id: 'local', role: 'member', via: 'mock'}
 });
}

const defaultMockProvider = createMockGraphProvider();

function mergeCatalogWithLocalDocs(catalog, queryDocs = []) {
 const base = catalog || {constants: [], ranges: [], entra: [], links: []};
 const localRanges = [];
 if (Array.isArray(queryDocs) && queryDocs.length > 0) {
  const localCat = buildGraphCatalog(
   queryDocs.map(d => ({id: d.roomId || d.doc?.id || '', state: d.doc || d, access: {mode: 'public'}})),
   [],
   {actor: {id: 'local', role: 'member', via: 'host'}}
  );
  localRanges.push(...(localCat.ranges || []));
 }
 const seenRangeIds = new Set((base.ranges || []).map(r => `${r.docId}:${r.rangeId || r.label}`));
 const mergedRanges = [...(base.ranges || [])];
 for (const lr of localRanges) {
  const key = `${lr.docId}:${lr.rangeId || lr.label}`;
  if (!seenRangeIds.has(key)) {
   seenRangeIds.add(key);
   mergedRanges.push(lr);
  }
 }
 const links = buildRoomLinkEntries(base.links || [], queryDocs);
 return {
  constants: base.constants || [],
  ranges: mergedRanges,
  entra: base.entra || [],
  streams: Array.isArray(base.streams) ? base.streams : [],
  messages: Array.isArray(base.messages) ? base.messages : [],
  links,
  media: Array.isArray(base.media) ? base.media : [],
  samples: Array.isArray(base.samples) ? base.samples : buildSampleCatalogEntries()
 };
}

/** Returnerar isolerade Consid | Sample-poster (aldrig blandade med kontorets äkta @konst.*). */
export function getSampleCatalogEntries(seed = 'consid_sample_v1') {
 return buildSampleCatalogEntries(seed);
}

/** Hämtar sökbar Graph-katalog (via registrerad provider, `/api/graph/catalog` eller mock-fallback). */
export async function fetchGraphCatalog({server = '', getHeaders = null, queryDocs = [], force = false} = {}) {
 if (customProvider?.getCatalog) {
  const cat = await customProvider.getCatalog({server, queryDocs, force});
  return mergeCatalogWithLocalDocs(cat, queryDocs);
 }
 const now = Date.now();
 if (!force && catalogCache.data && catalogCache.server === server && now - catalogCache.at < 15_000) {
  return mergeCatalogWithLocalDocs(catalogCache.data, queryDocs);
 }
 try {
  const headers = typeof getHeaders === 'function' ? getHeaders() : {};
  const res = await fetch(`${server}/api/graph/catalog`, {headers, credentials: 'same-origin'});
  if (res.ok) {
   const data = await res.json();
   catalogCache = {at: now, server, data};
   return mergeCatalogWithLocalDocs(data, queryDocs);
  }
 } catch {
  // Fall tillbaka till inbyggd lokal/mock-provider
 }
 const mockCat = defaultMockProvider.getCatalog({queryDocs});
 return mergeCatalogWithLocalDocs(mockCat, queryDocs);
}

/** Utvärderar ett Graph-uttryck via registrerad provider, `/api/graph/eval` eller mock-fallback. */
export async function evalGraphExpression(expr, {server = '', getHeaders = null, queryDocs = []} = {}) {
 if (customProvider?.evalExpr) {
  return await customProvider.evalExpr(expr, {server, queryDocs});
 }
 try {
  const headers = {
   'content-type': 'application/json',
   ...(typeof getHeaders === 'function' ? getHeaders() : {})
  };
  const res = await fetch(`${server}/api/graph/eval`, {
   method: 'POST',
   headers,
   credentials: 'same-origin',
   body: JSON.stringify({expr})
  });
  if (res.ok) {
   return await res.json();
  }
 } catch {
  // Fall tillbaka till inbyggd lokal/mock-provider
 }
 return defaultMockProvider.evalExpr(expr, {queryDocs});
}

/** Hämtar kontorets Bildbank-objekt från Graph-provider eller `/api/workspace/media`. */
export async function fetchMediaCatalog({server = '', getHeaders = null} = {}) {
 if (customProvider?.getMedia) {
  const res = await customProvider.getMedia({server});
  return {items: Array.isArray(res?.items) ? res.items : []};
 }
 try {
  const headers = typeof getHeaders === 'function' ? getHeaders() : {};
  const res = await fetch(`${server}/api/workspace/media`, {headers, credentials: 'same-origin'});
  if (res.ok) {
   const data = await res.json();
   return {items: Array.isArray(data?.items) ? data.items : []};
  }
 } catch {
  // Ignorera nätverksfel
 }
 return {items: []};
}
