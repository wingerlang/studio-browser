export declare function bindMindmapIntegrations(host: any, signal: any): void;
export declare function connectMindmapRealtime(host: any): Promise<void>;
export declare function wireMindmapCanvasKeyboard(host: any, signal: any): void;
export declare function handleMindmapGlobalKeyDown(host: any, e: any): undefined;
export declare function getMindmapRoomContext(host: any): {
    actorId?: string;
    trackDocCycle?: boolean;
    graph?: unknown;
    directory?: unknown;
    labelRegistry?: unknown;
    now?: string | number;
    scopeId?: string;
    workspace?: unknown;
    attendanceStore?: unknown;
    entraPeople?: unknown;
    onlineCount?: number;
    doc: (Record<string, unknown> & {
        id?: string;
        liveWidgets?: Record<string, unknown>;
        audienceView?: boolean;
    }) | null;
    viewerPrincipalId: string;
    audienceView: boolean;
    embedDepth: number;
    maxEmbedDepth: number;
    visitedIds: Set<string>;
    resolveGoal: (dsl: any, parsed?: null) => Record<string, unknown>;
    resolveView: (dsl: any, nextCtx?: {}) => Record<string, unknown>;
};
export declare function handleMindmapWidgetAction(host: any, act: any): any;
export declare function applyMindmapSearchState(host: any): void;
export declare function wireMindmapBarAndCanvas(host: any, curNode: any): void;
export declare function wireMindmapModalEvents(host: any, built: any): void;
export declare function generateMindmapContextMap(host: any, dsl?: string, opts?: {}): Promise<{
    ok: boolean;
    dsl: string;
    title: string;
    mindmapDoc: {
        kind: string;
        id: string;
        title: string;
        createdAt: number;
        seq: number;
        closedAt: null;
        theme: string;
        layoutMode: string;
        detailMode: string;
        permissions: {
            editMode: string;
            allowVotes: boolean;
        };
        timer: null;
        watermark: null;
        liveWidgets: {};
        rootId: string;
        people: {};
        nodes: {
            root: {
                id: string;
                parentId: null;
                text: string;
                description: string;
                hiddenNotes: string;
                tags: never[];
                color: string;
                collapsed: boolean;
                votes: never[];
                order: number;
                dx: number;
                dy: number;
                authorId: string;
                authorName: string;
                createdAt: number;
            };
        };
    };
    ops: Record<string, any>[];
    summary: {
        dsl: string;
        totalItems: number;
        concepts: number;
        decisions: number;
        goals: number;
        participants: number;
        events: number;
        goalEval: {
            current: number;
            target: number;
            uniqueParticipants: number;
            summaryText: string;
        } | null;
        audienceView: boolean;
        generatedAt: number;
    };
} | null>;
export declare function wireMindmapBulkBar(host: any, ids: any): void;
/** Öppnar eller skapar 1:1 Live-Ark-projektion från Mindmap utan att belasta element.mjs. */
export declare function openMindmapLiveArkProjection(host: any): Promise<any>;
