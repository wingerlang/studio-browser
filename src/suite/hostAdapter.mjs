// Host-adapter som frikopplar @emergens/tools från hårdkodade värdadresser och datakällor.
// Värdappar (t.ex. C3 eller fristående server) injicerar egna källor, apiBase och delningslänkar vid körning.

/**
 * @typedef {Object} HostAdapterConfig
 * @property {string} apiBase
 * @property {string} apiPrefix
 * @property {string} sessionsEndpoint
 * @property {string} eventsSourceKey
 * @property {string} usersSourceKey
 * @property {string} defaultOrganizationName
 * @property {Array<Record<string, unknown>>} dataSources
 * @property {((ctx: { roomId: string, tool?: string, server?: string } | string) => string) | null} shareUrlBuilder
 * @property {((tool: string, title?: string) => Promise<unknown>) | null} createRoom
 * @property {((opts?: import('../types/suite.d.mts').ConceptDocumentFilterOptions) => Promise<ReadonlyArray<Record<string, unknown>>>) | null} listDocuments
 * @property {((item: import('../types/suite.d.mts').ConceptDocumentListItem, opts?: { newTab?: boolean }) => void | Promise<unknown>) | null} openDocument
 * @property {((opts: { tool: string, title?: string, template?: string, visibility?: string }) => Promise<Record<string, unknown> | null>) | null} createDocument
 * @property {((documentId: string, pinned: boolean) => void | Promise<void>) | null} togglePinDocument
 * @property {((documentId: string) => void | Promise<void>) | null} recordVisit
 * @property {(() => Record<string, unknown> | null) | null} [getEntityContext]
 */

/** @type {Readonly<HostAdapterConfig>} */
const DEFAULT_HOST_ADAPTER = Object.freeze({
 apiBase: '',
 apiPrefix: '',
 sessionsEndpoint: '/api/sessions',
 eventsSourceKey: 'upcoming_events',
 usersSourceKey: 'users',
 defaultOrganizationName: '',
 dataSources: [],
 shareUrlBuilder: null,
 createRoom: null,
 listDocuments: null,
 openDocument: null,
 createDocument: null,
 togglePinDocument: null,
 recordVisit: null,
 getEntityContext: null
});

/** @type {HostAdapterConfig} */
let currentAdapter = {...DEFAULT_HOST_ADAPTER, dataSources: []};

/**
 * Konfigurerar global host-adapter för värdspecifika endpoints och datakällor.
 * @param {Partial<HostAdapterConfig>} [overrides]
 * @returns {HostAdapterConfig}
 */
export function configureHostAdapter(overrides = {}) {
 if (!overrides || typeof overrides !== 'object') return getHostAdapter();
 currentAdapter = {
  ...currentAdapter,
  ...(typeof overrides.apiBase === 'string' ? {apiBase: overrides.apiBase.replace(/\/+$/, '')} : {}),
  ...(typeof overrides.apiPrefix === 'string' ? {apiPrefix: overrides.apiPrefix.replace(/\/+$/, '')} : {}),
  ...(typeof overrides.sessionsEndpoint === 'string' && overrides.sessionsEndpoint.trim() ? {sessionsEndpoint: overrides.sessionsEndpoint.trim()} : {}),
  ...(typeof overrides.eventsSourceKey === 'string' && overrides.eventsSourceKey.trim() ? {eventsSourceKey: overrides.eventsSourceKey.trim()} : {}),
  ...(typeof overrides.usersSourceKey === 'string' && overrides.usersSourceKey.trim() ? {usersSourceKey: overrides.usersSourceKey.trim()} : {}),
  ...(typeof overrides.defaultOrganizationName === 'string' ? {defaultOrganizationName: overrides.defaultOrganizationName.trim()} : {}),
  ...(Array.isArray(overrides.dataSources) ? {dataSources: overrides.dataSources.map(ds => ({...ds}))} : {}),
  ...(overrides.shareUrlBuilder === null || typeof overrides.shareUrlBuilder === 'function' ? {shareUrlBuilder: overrides.shareUrlBuilder} : {}),
  ...(overrides.createRoom === null || typeof overrides.createRoom === 'function' ? {createRoom: overrides.createRoom} : {}),
  ...(overrides.listDocuments === null || typeof overrides.listDocuments === 'function' ? {listDocuments: overrides.listDocuments} : {}),
  ...(overrides.openDocument === null || typeof overrides.openDocument === 'function' ? {openDocument: overrides.openDocument} : {}),
  ...(overrides.createDocument === null || typeof overrides.createDocument === 'function' ? {createDocument: overrides.createDocument} : {}),
  ...(overrides.togglePinDocument === null || typeof overrides.togglePinDocument === 'function' ? {togglePinDocument: overrides.togglePinDocument} : {}),
  ...(overrides.recordVisit === null || typeof overrides.recordVisit === 'function' ? {recordVisit: overrides.recordVisit} : {}),
  ...(overrides.getEntityContext === null || typeof overrides.getEntityContext === 'function' ? {getEntityContext: overrides.getEntityContext} : {})
 };
 return getHostAdapter();
}

/**
 * Returnerar en läskopia av aktiv host-adapter.
 * @returns {HostAdapterConfig}
 */
export function getHostAdapter() {
 return {
  ...currentAdapter,
  dataSources: currentAdapter.dataSources.map(ds => ({...ds}))
 };
}

/**
 * Återställer host-adaptern till neutrala standardvärden.
 * @returns {HostAdapterConfig}
 */
export function resetHostAdapter() {
 currentAdapter = {...DEFAULT_HOST_ADAPTER, dataSources: []};
 return getHostAdapter();
}

/**
 * Löser API-basadress för ett verktyg utan att hårdkoda värdspecifika prefix.
 * @param {string} [server]
 * @param {string} [explicitApiBase]
 */
export function resolveToolApiBase(server = '', explicitApiBase = '') {
 const explicit = String(explicitApiBase || '')
  .trim()
  .replace(/\/+$/, '');
 if (explicit) return explicit;
 if (currentAdapter.apiBase) return currentAdapter.apiBase;
 const cleanServer = String(server || '')
  .trim()
  .replace(/\/+$/, '');
 const prefix = String(currentAdapter.apiPrefix || '')
  .trim()
  .replace(/\/+$/, '');
 if (prefix && cleanServer && !cleanServer.endsWith(prefix)) {
  return `${cleanServer}${prefix}`;
 }
 return cleanServer;
}

/** Bygger URL för en registrerad datakälla under `apiBase`. */
export function resolveHostDataSourceUrl(apiBase = '', sourceKey = '', query = '') {
 const base = resolveToolApiBase(apiBase);
 const cleanKey = encodeURIComponent(String(sourceKey || '').trim());
 const qs = query ? (String(query).startsWith('?') ? String(query) : `?${query}`) : '';
 return `${base}/api/data-sources/${cleanKey}${qs}`;
}
