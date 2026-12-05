export declare const XRAY_LENSES: readonly string[];
export declare const XRAY_LENS_META: Readonly<{
    lineage: {
        id: string;
        icon: string;
        label: string;
        shortLabel: string;
        desc: string;
    };
    provenance: {
        id: string;
        icon: string;
        label: string;
        shortLabel: string;
        desc: string;
    };
    sensitivity: {
        id: string;
        icon: string;
        label: string;
        shortLabel: string;
        desc: string;
    };
    deadcode: {
        id: string;
        icon: string;
        label: string;
        shortLabel: string;
        desc: string;
    };
}>;
/**
 * Klassificerar varje icke-redigerad cell efter härkomst:
 * live | probabilistic | formula | override | manual | label.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, any> | null} [evalCells]
 */
export declare function analyzeSheetProvenance(doc: Record<string, any>, sheetId: string, evalCells?: Record<string, any> | null): {
    cells: {};
    counts: {
        live: number;
        probabilistic: number;
        formula: number;
        override: number;
        manual: number;
        label: number;
    };
    overrides: {
        key: string;
        reason: 'history' | 'pattern';
        previousFormula: string;
        tooltip: string;
    }[];
};
/**
 * Beräknar känslighets-heatmap över uppströms indataceller mot vald eller auto-detekterad formelcell.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {string | null} [targetKey]
 * @param {{ perturbPct?: number, maxInputs?: number, maxTimeMs?: number, mcByFullId?: Map<string, any> | null }} [opts]
 */
export declare function analyzeSheetSensitivity(doc: Record<string, any>, sheetId: string, targetKey?: string | null, { perturbPct, maxInputs, maxTimeMs, mcByFullId }?: {
    perturbPct?: number;
    maxInputs?: number;
    maxTimeMs?: number;
    mcByFullId?: Map<string, any> | null;
}): {
    targetKey: null;
    targetLabel: string;
    targetDisplay: string;
    autoPicked: boolean;
    perturbPct: number;
    drivers: never[];
    byCell: {};
} | {
    targetKey: string;
    targetLabel: any;
    targetDisplay: string;
    autoPicked: boolean;
    perturbPct: number;
    drivers: {
        key: any;
        label: any;
        value: number;
        impact: number;
        sharePct: number;
        direction: string;
        intensity: number;
        rank: number;
        mcSharePct?: any;
    }[];
    byCell: {};
};
/**
 * Identifierar spökformler (oanvända formler) och övergivna indataceller som inget nedströms beror på.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {{ externalUsages?: any[] }} [opts]
 */
export declare function analyzeSheetDeadCode(doc: Record<string, any>, sheetId: string, { externalUsages }?: {
    externalUsages?: any[];
}): {
    cells: {};
    deadFormulas: any[];
    orphanInputs: any[];
    endpoints: any[];
    counts: {
        'dead-formula': number;
        'orphan-input': number;
        endpoint: number;
        used: number;
    };
};
/**
 * Gemensam ingångspunkt för Röntgen-analys beroende på aktiv lins.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {'lineage' | 'provenance' | 'sensitivity' | 'deadcode' | string} lens
 * @param {Record<string, any>} [opts]
 */
export declare function analyzeSheetXray(doc: Record<string, any>, sheetId: string, lens?: 'lineage' | 'provenance' | 'sensitivity' | 'deadcode' | string, opts?: Record<string, any>): {
    lens: string;
    provenance: {
        cells: {};
        counts: {
            live: number;
            probabilistic: number;
            formula: number;
            override: number;
            manual: number;
            label: number;
        };
        overrides: {
            key: string;
            reason: 'history' | 'pattern';
            previousFormula: string;
            tooltip: string;
        }[];
    };
    sensitivity?: undefined;
    deadcode?: undefined;
    lineage?: undefined;
} | {
    provenance?: undefined;
    lens: string;
    sensitivity: {
        targetKey: null;
        targetLabel: string;
        targetDisplay: string;
        autoPicked: boolean;
        perturbPct: number;
        drivers: never[];
        byCell: {};
    } | {
        targetKey: string;
        targetLabel: any;
        targetDisplay: string;
        autoPicked: boolean;
        perturbPct: number;
        drivers: {
            key: any;
            label: any;
            value: number;
            impact: number;
            sharePct: number;
            direction: string;
            intensity: number;
            rank: number;
            mcSharePct?: any;
        }[];
        byCell: {};
    };
    deadcode?: undefined;
    lineage?: undefined;
} | {
    provenance?: undefined;
    sensitivity?: undefined;
    lens: string;
    deadcode: {
        cells: {};
        deadFormulas: any[];
        orphanInputs: any[];
        endpoints: any[];
        counts: {
            'dead-formula': number;
            'orphan-input': number;
            endpoint: number;
            used: number;
        };
    };
    lineage?: undefined;
} | {
    provenance?: undefined;
    sensitivity?: undefined;
    deadcode?: undefined;
    lens: string;
    lineage: {
        key: string;
        directPrecedents: any[];
        precedents: any[];
        directDependents: any[];
        dependents: any[];
        crossSheetRefs: any;
        edges: {
            from: any;
            to: string;
            kind: string;
            direct: boolean;
            colorIdx: any;
        }[];
        chainNodes: string[];
        nodeColors: {};
        nodeRoles: {};
        inputCandidates: {
            key: any;
            label: any;
            value: any;
        }[];
    } | null;
};
