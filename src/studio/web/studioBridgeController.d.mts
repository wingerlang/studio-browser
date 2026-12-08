export declare function loadStudioLifecycleMap(roomId: any): any;
export declare function saveStudioLifecycleMap(roomId: any, map: any): void;
export declare function getStudioTabLifecycle(host: any, tab: any): {
    tabId: any;
    tool: any;
    roomId: any;
    title: any;
    unbound: boolean;
    boundConceptId: any;
    boundConceptTitle: any;
    lifecycleStatus: "active" | "archived" | "draft" | "superseded";
} | null;
export declare function markStudioTabAsUnbound(host: any, tab: any): void;
export declare function bindStudioTabToConcept(host: any, tabId: any, { conceptId, conceptTitle, lifecycleStatus }?: {
    conceptId?: string | undefined;
    conceptTitle?: string | undefined;
    lifecycleStatus?: string | undefined;
}): any;
export declare function promoteStudioTabToActive(host: any, tabId: any): any;
export declare function connectStudioRealtime(host: any): any;
export declare function handleStudioTransferEvent(host: any, e: any): Promise<void>;
export declare function handleStudioConvertBoardEvent(host: any, e: any): Promise<void>;
export declare function handleStudioSourceUpdatedEvent(host: any, e: any): void;
export declare function drainStudioLiveLinkQueue(host: any): Promise<void>;
export declare function applyOpsToChild(childEl: any, ops: any, { fromLiveSync }?: {
    fromLiveSync?: boolean | undefined;
}): Promise<boolean>;
export declare function propagateStudioLiveLinks(host: any, sourceRoomId: any, sourceDoc: any): Promise<void>;
export declare function reconcileStudioPaneLiveLinks(host: any, childEl: any): Promise<void>;
export declare function waitForStudioPaneReady(host: any, roomId: any, timeoutMs?: number): Promise<any>;
export declare function deliverTransferToTool(host: any, targetTool: any, items: any, targetTabId?: null, { liveLink, createNew }?: {
    createNew?: boolean | undefined;
    liveLink?: boolean | undefined;
}): Promise<{
    error?: undefined;
    ok: boolean;
    roomId: any;
    tabId: any;
    title: any;
    tool: any;
    open: () => void;
} | {
    open?: undefined;
    title?: undefined;
    tool?: undefined;
    roomId?: undefined;
    tabId?: undefined;
    ok: boolean;
    error: string;
}>;
export declare function handleStudioCommandCollect(host: any, e: any): void;
export declare function handleStudioQuerySources(host: any, e: any): void;
export declare function handleStudioOpenRoom(host: any, e: any): void;
export declare function openStudioQr(host: any): void;
