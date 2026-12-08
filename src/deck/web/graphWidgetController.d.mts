export declare function ensureDeckGraphCatalog(el: any, force?: boolean): any;
export declare function uploadDeckWorkspaceImage(el: any, file: any): Promise<{
    url: any;
    title: any;
} | null>;
export declare function uploadDeckWorkspaceMedia(el: any, file: any): Promise<{
    url: any;
    title: any;
    kind: string;
    mime: any;
    name: any;
} | null>;
export declare function insertDeckImageFreeBlock(el: any, slide: any, item: any): Promise<void>;
export declare function resolveDeckGraphTokensAsync(el: any, tokens?: any[]): Promise<void>;
export declare function fetchDeckLiveSourceView(el: any, binding: any, { force }?: {
    force?: boolean | undefined;
}): Promise<void>;
export declare function loadDeckAvailableSources(el: any, { force }?: {
    force?: boolean | undefined;
}): Promise<void>;
export declare function resolveDeckTok(el: any, val: any, slide?: null, idx?: number): string;
export declare function humanizeDeckLabel(el: any, val: any, slide?: null, idx?: number): string;
export declare function renderDeckChromeTokens(el: any, val: any, slide?: null, idx?: number): string;
export declare function getDeckRoomTimerValue(el: any, id: any): any;
export declare function getDeckRoomContextValue(el: any): {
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
export declare function handleDeckWidgetAction(el: any, act: any): any;
export declare function renderDeckRichHtml(el: any, val: any, slide?: null, idx?: number): string;
export declare function syncDeckUpcomingEvents(el: any, slide: any): Promise<void>;
