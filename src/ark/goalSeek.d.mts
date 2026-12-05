/**
 * Löser vilket värde i `byKey` som gör att formelcellen `targetKey` når `targetValue`.
 * Returnerar `{ok: true, solvedInput, achievedTarget, op, ...}` eller `{ok: false, error, errorCode}`.
 * @param {Record<string, any>} doc
 * @param {{sheetId?: string, targetKey?: string, targetValue?: string | number, byKey?: string, tolerance?: number, maxIterations?: number, maxTimeMs?: number, minBound?: number, maxBound?: number}} [opts]
 */
export declare function solveGoalSeek(doc: Record<string, any>, opts?: {
    sheetId?: string;
    targetKey?: string;
    targetValue?: string | number;
    byKey?: string;
    tolerance?: number;
    maxIterations?: number;
    maxTimeMs?: number;
    minBound?: number;
    maxBound?: number;
}): {
    ok: boolean;
    error: string;
    errorCode?: undefined;
    sheetId?: undefined;
    targetKey?: undefined;
    byKey?: undefined;
    originalInput?: undefined;
    solvedInput?: undefined;
    originalTarget?: undefined;
    achievedTarget?: undefined;
    targetValue?: undefined;
    residual?: undefined;
    elapsedMs?: undefined;
    op?: undefined;
    closestInput?: undefined;
    closestTarget?: undefined;
    iterations?: undefined;
} | {
    ok: boolean;
    error: string | undefined;
    errorCode: string;
    sheetId?: undefined;
    targetKey?: undefined;
    byKey?: undefined;
    originalInput?: undefined;
    solvedInput?: undefined;
    originalTarget?: undefined;
    achievedTarget?: undefined;
    targetValue?: undefined;
    residual?: undefined;
    elapsedMs?: undefined;
    op?: undefined;
    closestInput?: undefined;
    closestTarget?: undefined;
    iterations?: undefined;
} | {
    error?: undefined;
    errorCode?: undefined;
    ok: boolean;
    sheetId: any;
    targetKey: string;
    byKey: string;
    originalInput: number;
    solvedInput: any;
    originalTarget: number | null | undefined;
    achievedTarget: number | undefined;
    targetValue: number;
    residual: number;
    iterations: number;
    elapsedMs: number;
    op: {
        type: string;
        sheetId: any;
        key: string;
        raw: string;
    };
    closestInput?: undefined;
    closestTarget?: undefined;
} | {
    errorCode?: undefined;
    sheetId?: undefined;
    targetKey?: undefined;
    byKey?: undefined;
    originalInput?: undefined;
    solvedInput?: undefined;
    originalTarget?: undefined;
    achievedTarget?: undefined;
    targetValue?: undefined;
    residual?: undefined;
    elapsedMs?: undefined;
    op?: undefined;
    ok: boolean;
    error: string;
    closestInput: number;
    closestTarget: number | undefined;
    iterations: number;
};
