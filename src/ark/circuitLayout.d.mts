export declare const CIRCUIT_ZONES: readonly string[];
/**
 * Bygger en skiktad vänster-till-höger kretslayout för ett Concept | Ark-blad.
 * @param {import('../types/ark.d.mts').ArkDoc} doc
 * @param {string | null} [sheetId]
 * @param {{ evalCells?: Record<string, import('../types/ark.d.mts').EvalCellRecord> | null, mcByKey?: Record<string, Record<string, unknown>> | null, mcByFullId?: Map<string, Record<string, unknown>> | null, activeImpulses?: { sourceKeys?: string[], targetKeys?: string[], edges?: Array<Record<string, unknown>> } | null, principalId?: string | null, security?: Record<string, unknown> | null, now?: Date | number, roomContext?: Record<string, unknown> | null, mcIterations?: number }} [opts]
 */
export declare function buildCircuitLayout(doc: import('../types/ark.d.mts').ArkDoc, sheetId?: string | null, opts?: {
    evalCells?: Record<string, import('../types/ark.d.mts').EvalCellRecord> | null;
    mcByKey?: Record<string, Record<string, unknown>> | null;
    mcByFullId?: Map<string, Record<string, unknown>> | null;
    activeImpulses?: {
        sourceKeys?: string[];
        targetKeys?: string[];
        edges?: Array<Record<string, unknown>>;
    } | null;
    principalId?: string | null;
    security?: Record<string, unknown> | null;
    now?: Date | number;
    roomContext?: Record<string, unknown> | null;
    mcIterations?: number;
}): {
    sheetId: string;
    sheetName: string;
    nodes: (Record<string, unknown> | undefined)[];
    edges: ({
        id: string;
        from: any;
        to: any;
        kind: any;
    } & {
        isCycle: boolean;
        direction: string;
        impulse: null;
        impulseDepth: number;
    })[];
} & {
    columns: {
        layer: number;
        zone: {};
        x: number;
        label: string;
    }[];
    scenarios: ({
        id: string;
        name: string;
    } & {
        isActive: boolean;
        isBase: boolean;
    })[];
    cycleCount: number;
    bounds: {
        width: number;
        height: number;
    };
};
