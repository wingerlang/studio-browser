export declare function askBoardName(el: any): Promise<any>;
export declare function startBoardConnection(el: any): Promise<any>;
export declare function connectBoardRealtime(el: any, hello: any): void;
export declare function buildBoardUndoEntry(el: any, operation: any): {
    undo: () => any;
    redo: () => any;
} | null;
export declare function runBoardOp(el: any, operation: any, { skipHistory }?: {
    skipHistory?: boolean | undefined;
}): Promise<any>;
export declare function updateBoardSaveBtn(el: any): void;
export declare function saveBoardNow(el: any): Promise<boolean>;
export declare function onBoardSignal(el: any, kind: any, data: any, from: any): void;
export declare function revealBoardSilentRound(el: any): Promise<void>;
export declare function updateBoardCursors(el: any, cursors: any): void;
/** Startar eller öppnar en 1:1 live-projektion mot Concept | Ark i ett klick. */
export declare function openBoardLiveArkProjection(el: any): Promise<any>;
