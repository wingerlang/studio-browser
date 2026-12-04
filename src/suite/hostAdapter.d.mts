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
