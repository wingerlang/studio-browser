import { mergeProjectedRoomState } from './layerSecurity.mjs';
export { mergeProjectedRoomState };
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
 *  audienceView?: boolean,
 *  parentPlaceIds?: string[],
 *  resolver?: import('../types/core.d.mts').PersonIdentityResolver | null,
 *  _demoMapper?: { scrubText: (text: string) => string, mapPerson?: (orig: string) => string, mapEmail?: (orig: string, linked?: string | null) => string, mapEntity?: (kind: string, orig: string) => string } | null
 * }} [ctx]
 */
export declare function projectNodeForPrincipal(graph: any, nodeId: string, principalId: string, ctx?: {
    directory?: any;
    labelRegistry?: any;
    partitionStore?: any;
    includeChildren?: boolean;
    action?: 'READ' | 'WRITE' | 'SHARE' | 'PRESENT' | 'DECLASSIFY';
    demoAnonymize?: boolean;
    demoSeed?: string | null;
    cellSecurityBySheet?: Record<string, any> | null;
    declassifiedKeysBySheet?: Record<string, unknown> | null;
    stripSpeakerNotes?: boolean;
    audienceView?: boolean;
    parentPlaceIds?: string[];
    resolver?: import('../types/core.d.mts').PersonIdentityResolver | null;
    _demoMapper?: {
        scrubText: (text: string) => string;
        mapPerson?: (orig: string) => string;
        mapEmail?: (orig: string, linked?: string | null) => string;
        mapEntity?: (kind: string, orig: string) => string;
    } | null;
}): {
    id: any;
    kind: any;
    appType: any;
    redacted: boolean;
    labelHint: any;
} | {
    id: any;
    kind: any;
    appType: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    payload: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    pinned: boolean;
    lastOpenedAt: any;
    redacted: boolean;
} | null;
/**
 * Söker i grafen enbart över projicerade/tillåtna noder och fält.
 * Redacted-stubbar och invisible-noder exkluderas helt så inga hemliga sökord kan gissas via träffar.
 * @param {any} graph
 * @param {string} query
 * @param {string} principalId
 * @param {{ directory?: any, labelRegistry?: any, partitionStore?: any }} [ctx]
 */
export declare function projectSearchResults(graph: any, query: string, principalId: string, ctx?: {
    directory?: any;
    labelRegistry?: any;
    partitionStore?: any;
}): ({
    id: any;
    kind: any;
    appType: any;
    redacted: boolean;
    labelHint: any;
} | {
    id: any;
    kind: any;
    appType: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    payload: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    pinned: boolean;
    lastOpenedAt: any;
    redacted: boolean;
})[];
/**
 * Bygger en blixtsnabb översikt över vad som delas med vem, strikt filtrerad på anroparens behörighet.
 * @param {any} graph
 * @param {string} principalId
 * @param {{ directory?: any, labelRegistry?: any }} [ctx]
 */
export declare function summarizeSharingOverview(graph: any, principalId: string, ctx?: {
    directory?: any;
    labelRegistry?: any;
}): {
    items: {
        nodeId: any;
        title: any;
        kind: any;
        appType: any;
        inheritParent: boolean;
        labels: any[];
        rules: any;
        sharedExternally: boolean;
        expandedPrincipalCount: number;
    }[];
    byPrincipal: any[];
    byLabel: any;
    externalGuestCount: number;
};
/**
 * Säker export-projicering (JSON eller Markdown) utifrån betraktarens behörighet.
 * `redacted`-noder visas som `[🔒 Redacted]` med 0 bytes rådata och `invisible`-noder ger 0 tecken.
 */
export declare function projectExportTree(graph: any, rootId: any, principalId: any, { format, directory, labelRegistry, partitionStore }?: {
    directory?: null | undefined;
    format?: string | undefined;
    labelRegistry?: null | undefined;
    partitionStore?: null | undefined;
}): string | {
    id: any;
    kind: any;
    appType: any;
    redacted: boolean;
    labelHint: any;
} | {
    id: any;
    kind: any;
    appType: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    payload: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    pinned: boolean;
    lastOpenedAt: any;
    redacted: boolean;
} | null;
/**
 * Bygger Zero-Leak-säkrat korsverktygs-index ovanpå en Concept Graph via serverns `projectNodeForPrincipal`.
 * @param {Record<string, unknown>} [input]
 */
export declare function buildEntityBacklinkIndexForGraph(input?: Record<string, unknown>): import("../types/core.d.mts").EntityBacklinkIndex;
/**
 * Projicerar ett enskilt rumstillstånd (`ark`, `notes`, `deck`, `messages`, `source`) för `principalId` med `audienceView` och lagerskydd.
 * @param {Record<string, any> | null | undefined} state
 * @param {string} principalId
 * @param {Record<string, any>} [ctx]
 */
export declare function projectRoomStateForPrincipal(state: Record<string, any> | null | undefined, principalId: string, ctx?: Record<string, any>): any;
