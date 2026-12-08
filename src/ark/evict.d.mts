export declare const EVICT_MODES: readonly string[];
export declare function nextEvictCycleMode(mode: any): string;
/**
 * Fångar alla icke-tomma celler i målområdet som faktiskt skrivs över (hoppar alltid över redacted).
 * @param {Record<string, any>} sheet
 * @param {Array<{key?: string, raw?: unknown, clear?: boolean}>} incomingChanges
 * @param {string | null} [sheetId]
 */
export declare function captureOverwrittenSnapshot(sheet: Record<string, any>, incomingChanges: Array<{
    key?: string;
    raw?: unknown;
    clear?: boolean;
}>, sheetId?: string | null): {
    sheetId: any;
    items: {
        key: any;
        col: any;
        row: any;
        raw: string;
        style: {};
    }[];
    sourceBounds: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    };
    evictedBounds: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    };
    rangeRef: string;
} | null;
/**
 * Hittar närmaste lediga rektangel till höger, under eller på ett nytt blad.
 * Faller tillbaka från `'right'` till `'below'` om kolumnerna upp till 52 tar slut.
 */
export declare function findFreePlacement(sheet: any, sourceBounds: any, width: any, height: any, { mode, gap, excludeKeys }?: {
    excludeKeys?: null | undefined;
    gap?: number | undefined;
    mode?: string | undefined;
}): {
    mode: string;
    col: number;
    row: number;
    width: number;
    height: number;
    hasHeaderRow: boolean;
};
/**
 * Skapar reducer-operationer för att placera undanträngda värden i valt läge
 * och städa upp ev. föregående placering vid cykling.
 */
export declare function buildEvictPlacementOps(doc: any, snapshot: any, { mode, previousPlacement, newSheetId }?: {
    mode?: string | undefined;
    newSheetId?: null | undefined;
    previousPlacement?: null | undefined;
}): {
    mode?: undefined;
    ops?: undefined;
    ok: boolean;
    reason: string;
    nextMode?: undefined;
    placement?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    mode: string;
    nextMode: string;
    ops: ({
        name?: undefined;
        type: string;
        sheetId: any;
        changes: {
            key: any;
            clear: boolean;
            skipHistory: boolean;
        }[];
        id?: undefined;
    } | {
        sheetId?: undefined;
        changes?: undefined;
        type: string;
        id: string;
        name: string;
    } | {
        name?: undefined;
        id?: undefined;
        type: string;
        sheetId: string;
        changes: any[];
    })[];
    placement: {
        mode: string;
        sheetId: string;
        col: number;
        row: number;
        width: number;
        height: number;
        keys: string[];
        headerKey: string | null;
        rangeRef: string;
    };
} | {
    reason?: undefined;
    ok: boolean;
    mode: string;
    nextMode: string;
    ops: {
        type: string;
        sheetId: any;
        changes: any[];
    }[];
    placement: {
        mode: string;
        sheetId: any;
        col: number;
        row: number;
        width: number;
        height: number;
        keys: string[];
        headerKey: string | null;
        rangeRef: string;
    };
};
