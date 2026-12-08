export declare function ensureNotesGraphCatalog(el: any, force?: boolean): any;
export declare function resolveNotesGraphTokensAsync(el: any, tokens?: any[]): Promise<void>;
export declare function getNotesRoomTimerValue(el: any, id: any): any;
export declare function getNotesRoomContextValue(el: any): {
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
export declare function updateNotesOnlineChips(el: any): void;
export declare function handleNotesWidgetAction(el: any, act: any): any;
export declare function renderRichNotesHtmlForElement(el: any, raw: any): string;
export declare function uploadNotesWorkspaceImage(el: any, file: any): Promise<{
    url: any;
    title: any;
} | null>;
export declare function syncLiveTableBlock(el: any, pageId: any, blockId: any, { silent }?: {
    silent?: boolean | undefined;
}): Promise<boolean>;
export declare function insertLiveTableFromCatalogItem(el: any, pageId: any, blockId: any, item: any, { replaceEmpty }?: {
    replaceEmpty?: boolean | undefined;
}): Promise<boolean>;
export declare function onNotesLiveSourceUpdated(el: any): void;
export declare function openLiveSourceForBlock(el: any, pageId: any, blockId: any): boolean;
export declare function unlinkLiveBlock(el: any, pageId: any, blockId: any): boolean;
export declare function refreshNotesDataSource(el: any, pageId: any, block: any): Promise<void>;
/** Skannar och länkar personnamn i öppet Notes-dokument via den delade disambigueringsmodalen. */
export declare function openNotesPersonLinker(el: any): Promise<void>;
