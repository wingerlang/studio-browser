/** Sparar överskrivna värden och returnerar toast-knapp för undanflyttning. */
export declare function recordOverwrittenAndBuildToastAction(host: any, sheet: any, changes: any): {
    label: string;
    act: string;
} | null;
/** Markerar cellnycklar med tillfällig pulsanimation. */
export declare function flashCellKeys(host: any, keys: any, kind?: string): void;
/** Flyttar undan senast överskrivna cellvärden till höger, under eller nytt blad. */
export declare function evictLastOverwritten(host: any, { cycle, mode }?: {
    cycle?: boolean | undefined;
    mode?: null | undefined;
}): boolean;
/** Strukturerar markerade celler semantiskt (tabell, nyckel-värde, grupperat, transponerat). */
export declare function runSemanticOrganize(host: any, requestedMode?: null, { cycle }?: {
    cycle?: boolean | undefined;
}): boolean;
export declare function closePatternConfirmPopover(host: any): void;
export declare function applyDetectedPattern(host: any, { count, asFormula, force, evictOverwritten }?: {
    asFormula?: boolean | undefined;
    count?: number | undefined;
    evictOverwritten?: boolean | undefined;
    force?: boolean | undefined;
}): any;
export declare function triggerSmartPatternFill(host: any, { count, asFormula }?: {
    asFormula?: boolean | undefined;
    count?: number | undefined;
}): any;
export declare function openPatternConfirmPopover(host: any, { pat, ahead, count, asFormula }: {
    ahead: any;
    asFormula?: boolean | undefined;
    count?: number | undefined;
    pat: any;
}): void;
