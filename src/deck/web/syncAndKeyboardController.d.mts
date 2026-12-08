export declare function computeDeckVisualSignature(doc: any): string;
export declare function handleDeckCrdtMessage(el: any, msg: any): void;
export declare function connectDeckRealtime(el: any): void;
export declare function createNewDeckFromRescue(el: any): Promise<void>;
export declare function handleDeckKeyDown(el: any, e: any): void;
export declare function applyDeckSearchState(el: any): void;
export declare function applyDeckChipTokenEdit(el: any, { parentEditable, chipEl, oldRaw, nextValue, occurrence }: {
    chipEl: any;
    nextValue: any;
    occurrence?: number | undefined;
    oldRaw: any;
    parentEditable: any;
}): void;
