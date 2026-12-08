import { queryWorkspaceForPalette } from './paletteDslBridge.mjs';
/**
 * Registrerar en anpassad datakälla/provider i Magic Finder.
 * @param {{id: string, category?: string, label: string, search: (query: string, ctx: any) => Promise<any[]> | any[]}} provider
 */
export declare function registerFinderProvider(provider: {
    id: string;
    category?: string;
    label: string;
    search: (query: string, ctx: any) => Promise<any[]> | any[];
}): void;
export declare function unregisterFinderProvider(id: any): void;
export declare function listFinderProviders(): any[];
/**
 * Extraherar granulära valbara bitar (sidor, slides, block, grenar, ord) från ett öppet Studio-dokument.
 */
export declare function extractRoomSlices(tool: any, doc: any, roomId?: string, roomTitle?: string): any;
/**
 * Extraherar valbara bitar (bild, tabell, checklista eller textstycken) ur en uppladdad eller inklistrad lokal fil.
 */
export declare function extractFileSlices({ name, mimeType, textContent, dataUrl }?: {
    dataUrl?: string | undefined;
    mimeType?: string | undefined;
    name?: string | undefined;
    textContent?: string | undefined;
}): any[];
/**
 * Formaterar valda Magic Finder-objekt efter valt infogningsläge ('copy' | 'live' | 'shortcut').
 */
export declare function prepareFinderInsertItems(pickedItems: any, mode?: string): any;
/**
 * Filtrerar Magic Finder-objekt via gemensamma Zero-Leak Concept-DSL (`queryDsl`).
 * @param {Array<Record<string, any>>} items
 * @param {string} [query]
 * @param {{ category?: string, viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean, now?: number | string }} [ctx]
 */
export declare function filterFinderItems(items: Array<Record<string, any>>, query?: string, ctx?: {
    category?: string;
    viewerPrincipalId?: string;
    graph?: any;
    directory?: any;
    labelRegistry?: any;
    audienceView?: boolean;
    now?: number | string;
}): any[];
/**
 * Söker tvärs över `workspaceIndex` (coreStore, legacy & Source) för Magic Finder / `Ctrl+K` med `0 count-leak`.
 * @param {Parameters<typeof queryWorkspaceForPalette>[0]} workspaceInput
 * @param {string} [query]
 * @param {Parameters<typeof filterFinderItems>[2]} [ctx]
 */
export declare function searchWorkspaceFinder(workspaceInput: Parameters<typeof queryWorkspaceForPalette>[0], query?: string, ctx?: Parameters<typeof filterFinderItems>[2]): ({
    selectable: boolean;
    id: string;
    kind: any;
    category: string;
    itemType: any;
    appType: any;
    title: string;
    text: string;
    subtitle: string;
    tags: any[];
    collectionIds: any[];
    visibilityPartition: any;
    ownerPrincipalId: any;
    participants: any[];
    sharedWith: any[];
    security: any;
    status: string;
    occurredAt: any;
    sourceTool: string;
    sourceRoomId: string;
    roomId?: string | undefined;
    sourceNodeId: string;
    nodeId?: string | undefined;
    sourceEntityId: string;
    ref?: any;
    liveViewDsl?: string | undefined;
    shortcut?: {
        targetTool: string;
        targetRoomId: string;
        nodeId: string;
        dsl?: string | undefined;
        label: string;
    } | undefined;
    children: never[];
} | null)[];
/**
 * Fullständig DSL-sökning över `workspaceIndex` inkl. `totalCount`, `count`, `goal` och `suggestions` (`0 count-leak`).
 * @param {Parameters<typeof queryWorkspaceForPalette>[0]} workspaceInput
 * @param {string} [query]
 * @param {Record<string, any>} [ctx]
 */
export declare function queryWorkspaceFinder(workspaceInput: Parameters<typeof queryWorkspaceForPalette>[0], query?: string, ctx?: Record<string, any>): {
    items: ({
        selectable: boolean;
        id: string;
        kind: any;
        category: string;
        itemType: any;
        appType: any;
        title: string;
        text: string;
        subtitle: string;
        tags: any[];
        collectionIds: any[];
        visibilityPartition: any;
        ownerPrincipalId: any;
        participants: any[];
        sharedWith: any[];
        security: any;
        status: string;
        occurredAt: any;
        sourceTool: string;
        sourceRoomId: string;
        roomId?: string | undefined;
        sourceNodeId: string;
        nodeId?: string | undefined;
        sourceEntityId: string;
        ref?: any;
        liveViewDsl?: string | undefined;
        shortcut?: {
            targetTool: string;
            targetRoomId: string;
            nodeId: string;
            dsl?: string | undefined;
            label: string;
        } | undefined;
        children: never[];
    } | null)[];
    rawItems: Record<string, any>[];
    translated: {
        raw: string;
        dsl: string;
        usedPlainSwedish: boolean;
        chips: any;
        freeTerms: any[];
        pipes: string[];
        explanation: string;
        ast: {
            layer: number;
            raw: string;
            normalized: string;
            filter: {
                raw: string;
                groups: {
                    mineOnly: null;
                    unbound: null;
                    recurring: null;
                    unread: null;
                    hasAttachment: null;
                }[];
                chips: any[];
            };
            pipes: never[];
            rule: {
                kind: string;
                raw: string;
                whenRaw: string;
                thenRaw: string;
                when: import("../types/core.mjs").FacilitateCondition & {
                    filter?: ReturnType<typeof import("../core/dslGrammar.mjs").parseDslFilter>;
                    widget?: string;
                };
                actions: string[];
            };
        } | {
            layer: number;
            raw: string;
            normalized: string;
            filter: {
                raw: string;
                groups: {
                    mineOnly: null;
                    unbound: null;
                    recurring: null;
                    unread: null;
                    hasAttachment: null;
                }[];
                chips: any[];
            };
            pipes: ({
                kind: string;
                target: number;
                unit: string;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                mode?: undefined;
            } | {
                kind: string;
                mode: string;
                field: null;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                unit?: undefined;
            } | {
                kind: string;
                mode: string;
                field: string;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                unit?: undefined;
            } | {
                kind: string;
                op: any;
                field: string;
                raw: string;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                kind: string;
                dimension: string;
                raw: string;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                kind: string;
                by: string;
                raw: string;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                kind: string;
                field: any;
                direction: string;
                raw: string;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                kind: string;
                limit: number;
                raw: string;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                kind: string;
                view: any;
                raw: string;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                kind: string;
                raw: string;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            })[];
            rule: null;
        };
    } | null;
    totalCount: number;
    count: number;
    goal: {
        target: number | undefined;
        current: number;
        unit: string;
        pct: number;
        met: boolean;
    } | null;
    groups: {
        key: any;
        count: any;
        items: any;
    }[] | null;
    suggestions: any[];
    elapsedMs: number;
};
/**
 * Öppnar Studio Magic Finder / den gemensamma Ctrl+K-kommandopaletten.
 */
export declare function openMagicFinder(opts?: {}): {
    close: () => void;
    handleEscape: () => void;
    isClosed: () => boolean;
    backdrop: HTMLDivElement;
} | null;
