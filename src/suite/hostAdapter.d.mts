export type HostAdapterConfig = {
    apiBase: string;
    apiPrefix: string;
    sessionsEndpoint: string;
    eventsSourceKey: string;
    usersSourceKey: string;
    defaultOrganizationName: string;
    dataSources: Array<Record<string, unknown>>;
    shareUrlBuilder: ((ctx: {
        roomId: string;
        tool?: string;
        server?: string;
    } | string) => string) | null;
    createRoom: ((tool: string, title?: string) => Promise<unknown>) | null;
    listDocuments: ((opts?: import('../types/suite.d.mts').ConceptDocumentFilterOptions) => Promise<ReadonlyArray<Record<string, unknown>>>) | null;
    openDocument: ((item: import('../types/suite.d.mts').ConceptDocumentListItem, opts?: {
        newTab?: boolean;
    }) => void | Promise<unknown>) | null;
    createDocument: ((opts: {
        tool: string;
        title?: string;
        template?: string;
        visibility?: string;
    }) => Promise<Record<string, unknown> | null>) | null;
    togglePinDocument: ((documentId: string, pinned: boolean) => void | Promise<void>) | null;
    recordVisit: ((documentId: string) => void | Promise<void>) | null;
    getEntityContext?: (() => Record<string, unknown> | null) | null;
};
/**
 * Konfigurerar global host-adapter för värdspecifika endpoints och datakällor.
 * @param {Partial<HostAdapterConfig>} [overrides]
 * @returns {HostAdapterConfig}
 */
export declare function configureHostAdapter(overrides?: Partial<HostAdapterConfig>): HostAdapterConfig;
/**
 * Returnerar en läskopia av aktiv host-adapter.
 * @returns {HostAdapterConfig}
 */
export declare function getHostAdapter(): HostAdapterConfig;
/**
 * Återställer host-adaptern till neutrala standardvärden.
 * @returns {HostAdapterConfig}
 */
export declare function resetHostAdapter(): HostAdapterConfig;
/**
 * Löser API-basadress för ett verktyg utan att hårdkoda värdspecifika prefix.
 * @param {string} [server]
 * @param {string} [explicitApiBase]
 */
export declare function resolveToolApiBase(server?: string, explicitApiBase?: string): string;
/** Bygger URL för en registrerad datakälla under `apiBase`. */
export declare function resolveHostDataSourceUrl(apiBase?: string, sourceKey?: string, query?: string): string;
