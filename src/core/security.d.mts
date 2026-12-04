import { getNode } from './node.mjs';
export declare const SECURITY_ACTIONS: readonly string[];
export declare const PRINCIPAL_KINDS: readonly string[];
export declare const DENY_MODES: readonly string[];
/**
 * Skapar en katalog över Principals (användare, grupper, org-enheter, roller, externa gäster).
 * @param {Array<{ id: string, kind?: string, parentIds?: string[], label?: string }>} [principals]
 */
export declare function createPrincipalDirectory(principals?: Array<{
    id: string;
    kind?: string;
    parentIds?: string[];
    label?: string;
}>): {
    principals: Map<any, any>;
};
/**
 * Registrerar eller uppdaterar en Principal i katalogen.
 * @param {ReturnType<typeof createPrincipalDirectory>} directory
 * @param {{ id: string, kind?: string, parentIds?: string[], label?: string }} principal
 */
export declare function addPrincipal(directory: ReturnType<typeof createPrincipalDirectory>, principal: {
    id: string;
    kind?: string;
    parentIds?: string[];
    label?: string;
}): {
    id: string;
    kind: string | undefined;
    parentIds: string[];
    label: string;
};
/**
 * Expanderar en Principal transitivt uppåt genom `parentIds` med cykelskydd.
 * En `external_guest` får ALDRIG `'authenticated'` i sin expanderade mängd.
 * @param {ReturnType<typeof createPrincipalDirectory> | null | undefined} directory
 * @param {string} principalId
 * @returns {Set<string>}
 */
export declare function expandPrincipalIds(directory: ReturnType<typeof createPrincipalDirectory> | null | undefined, principalId: string): Set<string>;
/**
 * Skapar ett register över säkerhetsetiketter (t.ex. "LÖN", "STYRELSE", "KUNDHEMLIG").
 * @param {Array<Record<string, any>>} [labels]
 */
export declare function createLabelRegistry(labels?: Array<Record<string, any>>): {
    labels: Map<any, any>;
};
/**
 * Registrerar en säkerhetsetikett med defaultDenyMode och globala regler.
 * @param {ReturnType<typeof createLabelRegistry>} registry
 * @param {{ id: string, displayName?: string, defaultDenyMode?: 'invisible' | 'redacted', restricted?: boolean, rules?: Array<{ principalId: string, effect: 'ALLOW' | 'DENY', actions: string[] }> }} spec
 */
export declare function registerLabel(registry: ReturnType<typeof createLabelRegistry>, spec: {
    id: string;
    displayName?: string;
    defaultDenyMode?: 'invisible' | 'redacted';
    restricted?: boolean;
    rules?: Array<{
        principalId: string;
        effect: 'ALLOW' | 'DENY';
        actions: string[];
    }>;
}): {
    id: string;
    displayName: string;
    defaultDenyMode: "invisible" | "redacted" | undefined;
    restricted: boolean;
    rules: {
        principalId: string;
        effect: string;
        actions: string[];
    }[];
};
/**
 * Utvärderar om `principalId` får utföra `action` på `nodeId`.
 * Explicit DENY vinner alltid, inheritParent:false bryter föräldraarv,
 * restricted-labels kräver egen ALLOW, och live RefNode kräver behörighet på målet.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string} nodeId
 * @param {string} principalId
 * @param {'READ' | 'WRITE' | 'SHARE' | 'PRESENT' | 'DECLASSIFY'} [action]
 * @param {{ directory?: ReturnType<typeof createPrincipalDirectory> | null, labelRegistry?: ReturnType<typeof createLabelRegistry> | null, _visitedRefs?: Set<string> }} [opts]
 */
export declare function evaluateAccess(graph: Parameters<typeof getNode>[0], nodeId: string, principalId: string, action?: 'READ' | 'WRITE' | 'SHARE' | 'PRESENT' | 'DECLASSIFY', { directory, labelRegistry, _visitedRefs }?: {
    directory?: ReturnType<typeof createPrincipalDirectory> | null;
    labelRegistry?: ReturnType<typeof createLabelRegistry> | null;
    _visitedRefs?: Set<string>;
}): any;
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
