/**
 * Samlar strikt säkerhetskontext (`viewerPrincipalId`, `graph`, `directory`, `labelRegistry`, `audienceView`)
 * från `opts`, `contextOverrides`, `cmdCtx` och värdkomponent (`hostEl`).
 */
export declare function resolvePaletteSecurityContext({ hostEl, cmdCtx, opts, contextOverrides }?: {
    cmdCtx?: null | undefined;
    contextOverrides?: null | undefined;
    hostEl?: null | undefined;
    opts?: null | undefined;
}): {
    viewerPrincipalId: string;
    audienceView: boolean;
    graph: any;
    directory: any;
    labelRegistry: any;
    now: any;
};
/**
 * Konverterar en tillgänglig `WorkspaceIndex`-post till ett Magic Finder / `Ctrl+K`-objekt
 * (snabbhopp, live-vy, genväg eller beslut) med bevarad Zero-Leak-metadata.
 * @param {Record<string, any>} item
 */
export declare function indexItemToFinderItem(item: Record<string, any>): {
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
} | null;
/**
 * Söker `workspaceIndex` (och ev. `savedLenses`) via `executeQueryDsl` med garanterad Zero-Leak (`0 count-leak`).
 * @param {Record<string, any> | Array<Record<string, any>>} workspaceInput
 * @param {string} [query]
 * @param {Record<string, any>} [ctx]
 */
export declare function queryWorkspaceForPalette(workspaceInput?: Record<string, any> | Array<Record<string, any>>, query?: string, ctx?: Record<string, any>): {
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
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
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
            } | {
                target?: undefined;
                unit?: undefined;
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
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                kind: string;
                op: any;
                field: string;
                raw: string;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                kind: string;
                dimension: string;
                raw: string;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                kind: string;
                by: string;
                raw: string;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                kind: string;
                field: any;
                direction: string;
                raw: string;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                kind: string;
                limit: number;
                raw: string;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                kind: string;
                view: any;
                raw: string;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                kind: string;
                raw: string;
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
 * Hämtar Zero-Leak arbetsplatssvar från `POST /api/workspace/query` för Ctrl+K / Magic Finder.
 */
export declare function fetchRemoteWorkspacePaletteQuery(apiBase: any, query?: string, { audienceView, headers }?: {
    audienceView?: boolean | undefined;
    headers?: {} | undefined;
}): Promise<{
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
    totalCount: number;
    count: number;
    goal: any;
} | null>;
