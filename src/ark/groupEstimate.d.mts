/** Returnerar true när en gruppgissning får avslöjas enligt eget `revealed` + `facilitate`. */
export declare function isGroupEstimateRevealed(spec: any, facilitate?: null): boolean;
/** Returnerar true när `facilitate` kräver anonymisering av deltagarnamn och ID:n. */
export declare function isGroupEstimateAnonymous(facilitate?: null): boolean;
/** Hämtar normaliserad gruppgissningsspec från `sheet.groupEstimates[key]` eller `cell.groupEstimate`. */
export declare function getGroupEstimateSpec(sheet: any, key: any): {
    id?: string | undefined;
    sheetId?: string | undefined;
    cellKey?: string | undefined;
    label?: string | undefined;
    enabled: boolean;
    unit: any;
    min: number;
    max: number;
    step: number;
    revealed: boolean;
    entries: Record<string, import("../types/ark.d.mts").GroupEstimateEntry>;
} | null;
/** Normaliserar en `GroupEstimateSpec` med trygga gränser och per-actorId-poster. */
export declare function normalizeGroupEstimateSpec(raw: any, { sheetId, cellKey: key, facilitate }?: {
    cellKey?: undefined;
    facilitate?: null | undefined;
    sheetId?: undefined;
}): {
    id?: string | undefined;
    sheetId?: string | undefined;
    cellKey?: string | undefined;
    label?: string | undefined;
    enabled: boolean;
    unit: any;
    min: number;
    max: number;
    step: number;
    revealed: boolean;
    entries: Record<string, import("../types/ark.d.mts").GroupEstimateEntry>;
} | null;
/**
 * Skapar eller uppdaterar konfigurationen för en gruppgissningscell.
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [opts]
 */
export declare function configureGroupEstimate(doc: Record<string, any>, opts?: Record<string, any>): {
    op?: undefined;
    ok: boolean;
    doc: Record<string, any>;
    error: string;
    spec?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    doc: Record<string, any>;
    spec: {
        id?: string | undefined;
        sheetId?: string | undefined;
        cellKey?: string | undefined;
        label?: string | undefined;
        enabled: boolean;
        unit: any;
        min: number;
        max: number;
        step: number;
        revealed: boolean;
        entries: Record<string, import("../types/ark.d.mts").GroupEstimateEntry>;
    } | null;
    op: {
        type: string;
        sheetId: any;
        key: string;
        enabled: boolean;
        min: number;
        max: number;
        step: number;
        unit: any;
        label?: string | undefined;
        revealed: boolean;
    };
};
/**
 * Skickar in en deltagares reglagegissning utan att skriva över andra deltagares poster (stöder 50+ samtidiga deltagare).
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [opts]
 */
export declare function submitGroupEstimate(doc: Record<string, any>, opts?: Record<string, any>): {
    op?: undefined;
    spec?: undefined;
    ok: boolean;
    doc: Record<string, any>;
    error: string;
    entry?: undefined;
    entryCount?: undefined;
} | {
    op?: undefined;
    error?: undefined;
    ok: boolean;
    doc: Record<string, any>;
    spec: {
        id?: string | undefined;
        sheetId?: string | undefined;
        cellKey?: string | undefined;
        label?: string | undefined;
        enabled: boolean;
        unit: any;
        min: number;
        max: number;
        step: number;
        revealed: boolean;
        entries: Record<string, import("../types/ark.d.mts").GroupEstimateEntry>;
    } | null;
    entry: import("../types/ark.d.mts").GroupEstimateEntry;
    entryCount: number;
} | {
    error?: undefined;
    ok: boolean;
    doc: Record<string, any>;
    spec: {
        id?: string | undefined;
        sheetId?: string | undefined;
        cellKey?: string | undefined;
        label?: string | undefined;
        enabled?: boolean | undefined;
        unit?: any;
        min?: number | undefined;
        max?: number | undefined;
        step?: number | undefined;
        revealed?: boolean | undefined;
        entries: {
            [x: string]: import("../types/ark.d.mts").GroupEstimateEntry | {
                actorId: string;
                actorName?: string | undefined;
                value: number;
                updatedAt: number;
                at: number;
            };
        };
    };
    entry: {
        actorId: string;
        actorName?: string | undefined;
        value: number;
        updatedAt: number;
        at: number;
    };
    entryCount: number;
    op: {
        type: string;
        sheetId: any;
        key: string;
        actorId: string;
        actorName?: string | undefined;
        value: number;
        at: number;
    };
};
/** Slår samman två versioner av samma `GroupEstimateSpec` per `actorId` utan dataförlust. */
export declare function mergeGroupEstimateSpecs(specA: any, specB: any): any;
/** Omvandlar insamlade deltagarvärden till en deterministisk empirisk fördelning för `probSpec.mjs` + `probabilistic.mjs`. */
export declare function buildEmpiricalProbSpec(spec: any, { facilitate }?: {
    facilitate?: null | undefined;
}): {
    kind: string;
    values: number[];
    unit: any;
    expectedValue: number;
    count: number;
    raw: string;
} | null;
/** Samlar alla aktiva och avslöjade gruppgissningsceller till `findProbabilisticInputs` i `probabilistic.mjs`. */
export declare function collectGroupEstimateProbInputs(doc: any): {
    sheetId: any;
    sheetName: string;
    key: string;
    fullId: string;
    spec: {
        kind: string;
        values: number[];
        unit: any;
        expectedValue: number;
        count: number;
        raw: string;
    };
    isFormulaSource: boolean;
    label: any;
}[];
/** Returnerar evaluerad cellpost för en aktiv, avslöjad gruppgissningscell i `formulaEval.mjs`. */
export declare function resolveGroupEstimateEvalRecord(doc: any, sheet: any, key: any, colType: any, colMeta: any, opts?: {}): {
    raw: string;
    value: number;
    display: any;
    error: null;
    numeric: number;
    isFormula: boolean;
    isProbabilistic: boolean;
    probSpec: {
        kind: string;
        values: number[];
        unit: any;
        expectedValue: number;
        count: number;
        raw: string;
    };
} | null;
/**
 * Zero-Leak-projicering av en enskild `GroupEstimateSpec` för `principalId`.
 * Dolda celler returnerar `null` (0 bytes). Oavslöjade gissningar döljer andras värden/ID:n (`0 bytes`).
 * Anonymt läge (via `facilitate`) strippar riktiga `actorId` och `actorName` (`0 bytes`).
 */
export declare function projectGroupEstimateForPrincipal(spec: any, principalId: any, { facilitate, cellRedacted, cellInvisible }?: {
    cellInvisible?: boolean | undefined;
    cellRedacted?: boolean | undefined;
    facilitate?: null | undefined;
}): {
    id?: string | undefined;
    sheetId?: string | undefined;
    cellKey?: string | undefined;
    label?: string | undefined;
    enabled: boolean;
    unit: any;
    min: number;
    max: number;
    step: number;
    revealed: boolean;
    entryCount: number;
    entries: {
        [x: string]: {
            actorId: string;
            actorName?: string;
            value: number;
            updatedAt: number;
            at?: number;
        };
    };
} | null;
/** Zero-Leak-projicering av `sheet.groupEstimates` (samt `cell.groupEstimate` på tillåtna celler) för `projectArkSheetForPrincipal`. */
export declare function projectSheetGroupEstimatesForPrincipal(rawSheet: any, facilitate: any, isKeyAllowed: any, principalId: any, projectedCells?: null): Record<string, any> | undefined;
/** Skiftar `sheet.groupEstimates` när rader eller kolumner infogas/tas bort. */
export declare function shiftSheetGroupEstimates(sheet: any, dCol: any, dRow: any, { minCol, minRow }?: {
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
/** Applicerar `groupEstimate:*`-operationer i `modelRules.mjs`. */
export declare function applyGroupEstimateOp(next: any, doc: any, op: any, actor: any, canEdit: any): any;
