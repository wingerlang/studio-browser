export declare function ensureBoardGraphCatalog(el: any, force?: boolean): any;
export declare function resolveBoardGraphTokensAsync(el: any, tokens?: any[]): Promise<void>;
export declare function getBoardRoomTimerValue(el: any, id: any): any;
export declare function getBoardRoomContextValue(el: any): {
    doc: any;
    actorId: any;
    actor: any;
    onlineCount: number;
    onlineParticipants: any[];
    participants: {
        id: any;
        name: any;
    }[];
    roomUrl: any;
};
export declare function updateBoardOnlineChips(el: any): void;
export declare function handleBoardWidgetAction(el: any, act: any): any;
export declare function openBoardTimerEditor(el: any, noteId: any, focusInput?: boolean): void;
export declare function closeBoardTimerEditor(el: any, noteId: any): void;
export declare function applyBoardTimerEdit(el: any, noteId: any, specInput: any, labelInput?: string, explicitDurationMs?: null): Promise<boolean>;
export declare function handleBoardTimerClick(el: any, e: any): boolean;
export declare function handleBoardTimerSubmit(el: any, e: any): boolean;
export declare function handleBoardTimerKeydown(el: any, e: any): boolean;
export declare function renderBoardRichText(el: any, raw: any): string;
export declare function uploadBoardWorkspaceImage(el: any, file: any): Promise<{
    url: any;
    title: any;
} | null>;
export declare function createBoardImageCard(el: any, item: any, nearNote?: null): Promise<void>;
