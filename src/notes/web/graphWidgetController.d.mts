export declare function ensureNotesGraphCatalog(el: any, force?: boolean): any;
export declare function resolveNotesGraphTokensAsync(el: any, tokens?: any[]): Promise<void>;
export declare function getNotesRoomTimerValue(el: any, id: any): any;
export declare function getNotesRoomContextValue(el: any): {
    doc: any;
    actorId: any;
    actor: any;
    onlineCount: number;
    onlineParticipants: any[];
    participants: any[];
    roomUrl: string;
};
export declare function updateNotesOnlineChips(el: any): void;
export declare function handleNotesWidgetAction(el: any, act: any): any;
export declare function renderRichNotesHtmlForElement(el: any, raw: any): string;
export declare function uploadNotesWorkspaceImage(el: any, file: any): Promise<{
    url: any;
    title: any;
} | null>;
export declare function onNotesLiveSourceUpdated(el: any): void;
export declare function openLiveSourceForBlock(el: any, pageId: any, blockId: any): boolean;
export declare function unlinkLiveBlock(el: any, pageId: any, blockId: any): boolean;
export declare function refreshNotesDataSource(el: any, pageId: any, block: any): Promise<void>;
