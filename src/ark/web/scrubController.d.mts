/** Beräknar smart stegstorlek utifrån basvärde, kolumntyp och finjustering (Shift). */
export declare function computeScrubStep(baseValue: any, { colType, fine }?: {
    colType?: string | undefined;
    fine?: boolean | undefined;
}): number;
/** Formaterar scrubbat tal till cellens råsträng och bevarar %-suffix vid behov. */
export declare function formatScrubRaw(nextNum: any, origRaw?: string, colType?: string): string;
/** Kontrollerar om en cell kan scrubbas med Alt+drag (inklusive Zero-Leak-spärr). */
export declare function canScrubCell(doc: any, sheetId: any, key: any, evaluatedCells?: null): {
    mode?: undefined;
    ok: boolean;
    blocked: boolean;
    reason: string | undefined;
    key?: undefined;
    colType?: undefined;
    origRaw?: undefined;
    startValue?: undefined;
    lock?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    blocked: boolean;
    mode: string;
    key: string;
    colType: any;
    origRaw: string;
    startValue: number;
    lock: any;
};
/** Bygger nästa lokala förhandsgranskningsdokument för en scrub-frame utan att mutera `doc`. */
export declare function buildScrubPreviewState(doc: any, sheetId: any, scrubState: any, nextNum: any): {
    solved?: undefined;
    solvedLocks?: undefined;
    ok: boolean;
    blocked: boolean;
    error: string;
    previewDoc: null;
    nextNum?: undefined;
    nextRaw?: undefined;
} | {
    solved?: undefined;
    solvedLocks?: undefined;
    ok: boolean;
    blocked: boolean;
    error: any;
    nextNum: number;
    previewDoc: null;
    nextRaw?: undefined;
} | {
    error?: undefined;
    solvedLocks?: undefined;
    ok: boolean;
    blocked: boolean;
    nextNum: number;
    nextRaw: string;
    previewDoc: {
        sheets: any;
    };
    solved: {
        ok: true;
        blocked: boolean;
        sheetId: any;
        targetKey: string;
        byKey: string;
        targetValue: number;
        originalInput: number | undefined;
        solvedInput: any;
        achievedTarget: number | undefined;
        delta: number;
        op: {
            type: string;
            sheetId: any;
            key: string;
            raw: string;
        } | undefined;
    };
} | {
    error?: undefined;
    solved?: undefined;
    ok: boolean;
    blocked: boolean;
    nextNum: number;
    nextRaw: string;
    previewDoc: Record<string, any>;
    solvedLocks: {
        ok: true;
        blocked: boolean;
        sheetId: any;
        targetKey: string;
        byKey: string;
        targetValue: number;
        originalInput: number | undefined;
        solvedInput: any;
        achievedTarget: number | undefined;
        delta: number;
        op: {
            type: string;
            sheetId: any;
            key: string;
            raw: string;
        } | undefined;
    }[];
} | {
    error?: undefined;
    solved?: undefined;
    solvedLocks?: undefined;
    ok: boolean;
    blocked: boolean;
    nextNum: number;
    nextRaw: string;
    previewDoc: {
        sheets: any;
    };
};
/** Exekverar en enskild rAF-frame för mjuk 60 fps lokal simulering. */
export declare function flushScrubFrame(host: any): void;
/** Startar Alt+horisontellt pekardrag (scrubbing) på en cell. */
export declare function startCellScrub(host: any, key: any, e: any): boolean;
/** Köar en rAF-uppdatering under aktivt scrub-drag (60 fps batching, 0 server-anrop). */
export declare function updateCellScrub(host: any, e: any): boolean;
/** Avslutar scrub-drag och committar EN atomisk op så Ctrl+Z alltid återställer i 1 steg. */
export declare function finishCellScrub(host: any): boolean;
/** Avbryter pågående scrub utan att skicka någon operation. */
export declare function cancelCellScrub(host: any): boolean;
