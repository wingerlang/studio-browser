/** Ordna lappar i sektionen vid grid/compact-läge och/eller låt sektionen växa automatiskt. */
export declare function arrangeSection(state: any, sectionId: any): {
    state: any;
    touchedNotes: any[];
    sectionChanged: boolean;
};
/** Flyttar underliggande kort nedåt när en instruktionslapp eller rubrik skapas rakt ovanpå dem. */
export declare function pushDownUnderOverlay(state: any, overlayNote: any, gap?: number): {
    state: any;
    touchedNotes: any[];
    sectionChanged: boolean;
};
/** Returnerar true om något objekt på fliken ligger långt ifrån huvudklustret. */
export declare function hasScatteredItems(state: any, tabId?: string, maxDist?: number): boolean;
/** Hittar en ledig position (x, y) på fliken så att nya objekt aldrig hamnar på/under befintliga. */
export declare function findOpenSpot(state: any, tabId?: string, w?: number, h?: number, preferCenter?: {
    x: number;
    y: number;
}): {
    x: number;
    y: number;
};
export declare function gatherBoardItems(state: any, op: any, actor: any): {
    ok: boolean;
    error: any;
} | {
    ok: boolean;
    state: any;
    touched: {
        all?: undefined;
    };
} | {
    ok: boolean;
    state: any;
    touched: {
        all: boolean;
    };
};
