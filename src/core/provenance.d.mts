/**
 * Skapar ett nytt provenance-objekt för en Concept-nod eller atom.
 * @param {{ actorId?: string, changeSetId?: string | null, clonedFromNodeId?: string | null, now?: number | string, revisionId?: string | null }} [opts]
 */
export declare function createProvenance({ actorId, changeSetId, clonedFromNodeId, now, revisionId }?: {
    actorId?: string;
    changeSetId?: string | null;
    clonedFromNodeId?: string | null;
    now?: number | string;
    revisionId?: string | null;
}): {
    createdBy: string;
    createdAt: string;
    updatedBy: string;
    updatedAt: string;
    revisionId: string;
    changeSetId: string | null;
    clonedFromNodeId: string | null;
};
/**
 * Stegar befintligt provenance vid ändring; bevarar alltid skapare och klonursprung.
 * @param {ReturnType<typeof createProvenance> | null | undefined} prev
 * @param {{ actorId?: string, changeSetId?: string | null, now?: number | string }} [opts]
 */
export declare function touchProvenance(prev: ReturnType<typeof createProvenance> | null | undefined, { actorId, changeSetId, now }?: {
    actorId?: string;
    changeSetId?: string | null;
    now?: number | string;
}): {
    createdBy: string;
    createdAt: string;
    updatedBy: string;
    updatedAt: string;
    revisionId: string;
    changeSetId: string | null;
    clonedFromNodeId: string | null;
};
/**
 * Skapar en delad operationslogg med stöd för batchar, redo-stack och valfri per-actor undo/redo.
 * @param {{ maxEntries?: number }} [opts]
 */
export declare function createOpLog({ maxEntries }?: {
    maxEntries?: number;
}): {
    maxEntries: number;
    seq: number;
    entries: never[];
    redoEntries: never[];
    activeBatch: null;
};
/**
 * Registrerar en operation (och dess invers) i loggen och rensar redo-historiken.
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ id?: string, actorId?: string, changeSetId?: string, nodeId?: string, op: unknown, inverse: unknown, at?: number | string }} entry
 */
export declare function recordOp(log: ReturnType<typeof createOpLog>, entry: {
    id?: string;
    actorId?: string;
    changeSetId?: string;
    nodeId?: string;
    op: unknown;
    inverse: unknown;
    at?: number | string;
}): {
    id: string;
    seq: any;
    actorId: string;
    changeSetId: any;
    nodeId: string | null;
    op: any;
    inverse: any;
    at: string;
};
/**
 * Öppnar en atomisk batch så att flera efterföljande recordOp ångras i ett enda Ctrl+Z.
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ actorId?: string, changeSetId?: string }} [meta]
 */
export declare function beginBatch(log: ReturnType<typeof createOpLog>, meta?: {
    actorId?: string;
    changeSetId?: string;
}): string;
/**
 * Stänger pågående batch och lägger in dess operationer i huvudloggen.
 * @param {ReturnType<typeof createOpLog>} log
 */
export declare function commitBatch(log: ReturnType<typeof createOpLog>): {
    ok: boolean;
    reason: string;
    count: number;
    changeSetId?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    changeSetId: any;
    count: any;
};
/**
 * Ångrar den senaste operationen eller batchen (valfritt filtrerat per actorId).
 * Returnerar `ops` i exekveringsordning (inverser från nyaste till äldsta).
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ actorId?: string | null }} [opts]
 */
export declare function undo(log: ReturnType<typeof createOpLog>, { actorId }?: {
    actorId?: string | null;
}): {
    ok: boolean;
    reason: string;
    groupId: null;
    ops: never[];
} | {
    reason?: undefined;
    ok: boolean;
    groupId: any;
    ops: {
        id: any;
        nodeId: any;
        actorId: any;
        changeSetId: any;
        op: any;
        originalOp: any;
    }[];
};
/**
 * Gör om senast ångrade operation eller batch (valfritt filtrerat per actorId).
 * Returnerar `ops` i ursprunglig framåtordning.
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ actorId?: string | null }} [opts]
 */
export declare function redo(log: ReturnType<typeof createOpLog>, { actorId }?: {
    actorId?: string | null;
}): {
    ok: boolean;
    reason: string;
    groupId: null;
    ops: never[];
} | {
    reason?: undefined;
    ok: boolean;
    groupId: any;
    ops: {
        id: any;
        nodeId: any;
        actorId: any;
        changeSetId: any;
        op: any;
        inverse: any;
    }[];
};
/**
 * Filtrerar noder/block/celler/lappar för "Visa bara våra/mina tillägg" över hela sviten.
 * @param {Iterable<any>} items
 * @param {{ actorIds?: string[], since?: number | string | null }} [opts]
 */
export declare function filterContributions(items: Iterable<any>, { actorIds, since }?: {
    actorIds?: string[];
    since?: number | string | null;
}): {
    matchedIds: Set<any>;
    dimmedIds: Set<any>;
    summary: {
        total: number;
        matched: number;
        byActor: {};
    };
};
