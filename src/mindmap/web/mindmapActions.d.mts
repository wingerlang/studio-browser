export declare function bindMindmapIntegrations(host: any, signal: any): void;
export declare function connectMindmapRealtime(host: any): Promise<void>;
export declare function wireMindmapCanvasKeyboard(host: any, signal: any): void;
export declare function handleMindmapGlobalKeyDown(host: any, e: any): undefined;
export declare function getMindmapRoomContext(host: any): {
    doc: any;
    actorId: any;
    actor: any;
    onlineCount: number;
    onlineParticipants: any[];
    participants: any[];
    roomUrl: string;
};
export declare function handleMindmapWidgetAction(host: any, act: any): any;
export declare function applyMindmapSearchState(host: any): void;
export declare function wireMindmapBarAndCanvas(host: any, curNode: any): void;
export declare function wireMindmapModalEvents(host: any, built: any): void;
export declare function wireMindmapBulkBar(host: any, ids: any): void;
