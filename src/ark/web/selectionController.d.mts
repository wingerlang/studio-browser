/** Returnerar primär markeringsrektangel. */
export declare function selectionBounds(host: any): {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
};
/** Returnerar samtliga markeringsrektanglar inklusive extra Ctrl-markeringar. */
export declare function getAllSelectionBounds(host: any): {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
}[];
export declare function isCellSelected(host: any, col: any, row: any): boolean;
export declare function isColSelected(host: any, col: any): boolean;
export declare function isRowSelected(host: any, row: any): boolean;
export declare function selectionRangeRef(host: any): string;
export declare function selectedKeys(host: any): string[];
export declare function setSelection(host: any, col: any, row: any, extend?: boolean, { addRange, keepExtras }?: {
    addRange?: boolean | undefined;
    keepExtras?: boolean | undefined;
}): void;
export declare function stepFromActiveCell(host: any, dx: any, dy: any): {
    col: any;
    row: any;
};
export declare function findJumpEdge(sheet: any, col: any, row: any, dx: any, dy: any): {
    col: any;
    row: any;
};
export declare function broadcastCursor(host: any): void;
export declare function computeSelectionStats(host: any): {
    min?: undefined;
    max?: undefined;
    count: number;
    numCount?: undefined;
    sum?: undefined;
    avg?: undefined;
} | {
    count: number;
    numCount: number;
    sum: any;
    avg: number;
    min: number;
    max: number;
};
export declare function selectAllCells(host: any): void;
export declare function focusEntityRef(host: any, entityId: any): boolean;
/** Synkroniserar visuell markering, fyllhandtag och topplist utan full omrendering. */
export declare function updateSelectionVisuals(host: any): void;
/** Renderar andra deltagares markörer i rutnätet utan HTML-strängsinjektion. */
export declare function renderRemoteCursors(host: any): void;
