export declare function ensureDeckGraphCatalog(el: any, force?: boolean): any;
export declare function uploadDeckWorkspaceImage(el: any, file: any): Promise<{
    url: any;
    title: any;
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
export declare function renderDeckChromeTokens(el: any, val: any, slide?: null, idx?: number): string;
export declare function getDeckRoomTimerValue(el: any, id: any): any;
export declare function getDeckRoomContextValue(el: any): {
    doc: any;
    actorId: any;
    actor: any;
    onlineCount: number;
    onlineParticipants: any[];
    participants: any[];
    roomUrl: any;
};
export declare function handleDeckWidgetAction(el: any, act: any): any;
export declare function renderDeckRichHtml(el: any, val: any, slide?: null, idx?: number): string;
export declare function syncDeckUpcomingEvents(el: any, slide: any): Promise<void>;
