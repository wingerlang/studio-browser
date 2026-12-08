export type LockedTarget = import('../types/ark.d.mts').LockedTarget;
export type ImpulseEdge = import('../types/ark.d.mts').ImpulseEdge;
/**
 * Kontrollerar Zero-Leak-säkerhet för målcell, elastisk hävstång och samtliga uppströmsceller i kedjan.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {string | null} [byKey]
 * @param {Record<string, unknown>} [opts]
 */
export declare function isLockedTargetSafe(doc: Record<string, unknown>, sheetId: string, targetKey: string, byKey?: string | null, opts?: Record<string, unknown>): {
    safe: boolean;
    errorCode: string;
    error: string;
} | {
    error?: undefined;
    errorCode?: undefined;
    safe: boolean;
};
/**
 * Listar elastiska indatakandidater för en formelcell, rangordnade efter känslighet och derivata.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {Record<string, unknown>} [opts]
 */
export declare function listElasticCandidates(doc: Record<string, unknown>, sheetId: string, targetKey: string, opts?: Record<string, unknown>): {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
    candidates: never[];
    defaultByKey: string;
    targetKey?: undefined;
} | {
    ok: true;
    blocked: boolean;
    targetKey: string;
    candidates: {
        key: string;
        label: any;
        value: number;
        impact: number;
        sharePct: number;
        derivative: number;
        direction: any;
    }[];
    defaultByKey: string;
};
/**
 * Väljer automatiskt den elastiska indatacell som har störst känslighet / derivata för `targetKey`.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {Record<string, unknown>} [opts]
 */
export declare function pickElasticCandidate(doc: Record<string, unknown>, sheetId: string, targetKey: string, opts?: Record<string, unknown>): {
    key: string;
    label: any;
    value: number;
    impact: number;
    sharePct: number;
    derivative: number;
    direction: any;
} | null;
/**
 * Löser ett enskilt låst målvärde baklänges via `solveGoalSeek` med Zero-Leak-spärr.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {Omit<Partial<LockedTarget>, 'targetValue'> & { targetValue: number | string }} lockSpec
 * @param {Record<string, unknown>} [opts]
 */
export declare function solveLockedTarget(doc: Record<string, unknown>, sheetId: string, lockSpec: Omit<Partial<LockedTarget>, 'targetValue'> & {
    targetValue: number | string;
}, opts?: Record<string, unknown>): {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
} | {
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
/**
 * Beräknar omvända impulskanter (`direction: 'reverse'`) bakåt från låst målcell till elastisk hävstång.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {string} byKey
 * @param {{ prevEvalCells?: Record<string, { numeric?: number | null }> | null, nextEvalCells?: Record<string, { numeric?: number | null }> | null, inputDelta?: number, maxDepth?: number, maxEdges?: number, actor?: Record<string, unknown> }} [opts]
 * @returns {Array<ImpulseEdge & { delta: number }>}
 */
export declare function computeReverseImpulseEdges(doc: Record<string, unknown>, sheetId: string, targetKey: string, byKey: string, opts?: {
    prevEvalCells?: Record<string, {
        numeric?: number | null;
    }> | null;
    nextEvalCells?: Record<string, {
        numeric?: number | null;
    }> | null;
    inputDelta?: number;
    maxDepth?: number;
    maxEdges?: number;
    actor?: Record<string, unknown>;
}): Array<ImpulseEdge & {
    delta: number;
}>;
/**
 * Löser och aktiverar ett låst mål (`target:lock`) på ett blad utan att mutera indata-dokumentet vid fel.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {Record<string, unknown>} op
 * @param {Record<string, unknown>} [actor]
 */
export declare function applyLockTarget(doc: Record<string, unknown>, sheetId: string, op: Record<string, unknown>, actor?: Record<string, unknown>): {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
} | {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
    candidates: never[];
    defaultByKey: string;
    targetKey?: undefined;
    doc: Record<string, unknown>;
    solved?: undefined;
    reverseEdges?: undefined;
} | {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
    doc: Record<string, unknown>;
    solved?: undefined;
    reverseEdges?: undefined;
} | {
    ok: true;
    blocked: boolean;
    doc: Record<string, any>;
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
    reverseEdges: (import("../types/ark.d.mts").ImpulseEdge & {
        delta: number;
    })[];
};
/**
 * Räknar om alla berörda låsta mål efter en uppströmsändring och producerar omvända impulskanter.
 * Vid olösbart lås eller Zero-Leak-överträdelse avbryts operationen säkert utan korruption.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {{ changedKeys?: string[], actor?: Record<string, unknown>, prevEvalCells?: Record<string, { numeric?: number | null }> | null, maxTimeMs?: number }} [opts]
 */
export declare function reconcileLockedTargets(doc: Record<string, unknown>, sheetId: string, opts?: {
    changedKeys?: string[];
    actor?: Record<string, unknown>;
    prevEvalCells?: Record<string, {
        numeric?: number | null;
    }> | null;
    maxTimeMs?: number;
}): {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
} | {
    ok: false;
    blocked: boolean;
    errorCode: any;
    error: any;
    reverseEdges?: undefined;
    doc: Record<string, unknown>;
    changed?: undefined;
    solvedLocks?: undefined;
    sourceKeys?: undefined;
    targetKeys?: undefined;
} | {
    ok: true;
    blocked: boolean;
    doc: Record<string, any>;
    changed: boolean;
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
    reverseEdges: (import("../types/ark.d.mts").ImpulseEdge & {
        delta: number;
    })[];
    sourceKeys: string[];
    targetKeys: string[];
};
