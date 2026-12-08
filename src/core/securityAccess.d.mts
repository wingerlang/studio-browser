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
 * @param {{ id: string, kind?: string, parentIds?: string[], label?: string, email?: string }} principal
 */
export declare function addPrincipal(directory: ReturnType<typeof createPrincipalDirectory>, principal: {
    id: string;
    kind?: string;
    parentIds?: string[];
    label?: string;
    email?: string;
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
export declare function strictestDenyMode(modes: any): "invisible" | "redacted";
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
