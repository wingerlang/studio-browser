/**
 * Säkerställer att klibbiga etiketter, DENY-regler, taint och striktaste denyMode
 * följer med när en nod eller atom kopieras/klonas.
 * @param {Record<string, any>} sourceNode
 * @param {Record<string, any>} [targetSecurity]
 */
export declare function inheritSecurityOnClone(sourceNode: Record<string, any>, targetSecurity?: Record<string, any>): {
    inheritParent: boolean;
    rules: any[];
    labels: any[];
    denyMode: string;
    taintedByNodeIds: any[];
    declassifiedAggregate: boolean;
};
/**
 * Avklassificerar etiketter eller godkänner aggregerad formelvy (kräver DECLASSIFY-behörighet).
 * Loggar alltid händelsen i `auditLog`.
 * @param {any} graph
 * @param {string} nodeId
 * @param {{ principalId: string, directory?: any, labelRegistry?: any, removeLabels?: string[], approveAggregate?: boolean, reason?: string, auditLog?: any[], now?: number | string }} opts
 */
export declare function declassifyNode(graph: any, nodeId: string, { principalId, directory, labelRegistry, removeLabels, approveAggregate, reason, auditLog, now }: {
    principalId: string;
    directory?: any;
    labelRegistry?: any;
    removeLabels?: string[];
    approveAggregate?: boolean;
    reason?: string;
    auditLog?: any[];
    now?: number | string;
}): {
    node: any;
    auditEntry: {
        at: string;
        principalId: string;
        nodeId: any;
        removedLabels: string[];
        approveAggregate: boolean;
        reason: string;
    };
};
/**
 * Avgör om en nod ska brytas ut till en egen fysisk säkerhetspartition.
 * @param {Record<string, any>} node
 */
export declare function requiresSecurityPartition(node: Record<string, any>): boolean;
/**
 * Isolerad nyckel-värde-lagring per `payloadRef` så skyddad data inte bäddas in i föräldranodens payload.
 */
export declare function createPartitionStore(): {
    set(payloadRef: any, payload: any): void;
    get(payloadRef: any): any;
    has(payloadRef: any): boolean;
    delete(payloadRef: any): boolean;
    keys(): any[];
};
/**
 * Fryser en live RefNode till en `snapshot`.
 * Om `declassifyForPublic` är false klistras målnodens effektiva etiketter/DENY-regler fast på
 * RefNoden så att den frysta ögonblicksbilden aldrig kringgår skydd.
 * Om `declassifyForPublic` är true krävs `DECLASSIFY` på målet (loggas i `auditLog`).
 */
export declare function freezeRefSnapshot(graph: any, refNodeId: any, { principalId, directory, labelRegistry, partitionStore, declassifyForPublic, reason, auditLog, now }: {
    auditLog?: never[] | undefined;
    declassifyForPublic?: boolean | undefined;
    directory?: null | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
    partitionStore?: null | undefined;
    principalId: any;
    reason?: string | undefined;
}): {
    node: any;
    snapshotData: {
        targetNodeId: any;
        title: any;
        properties: any;
        payload: any;
        frozenAt: string;
        frozenBy: string;
    };
};
