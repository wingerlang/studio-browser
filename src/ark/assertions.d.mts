/**
 * Samlar alla modellkontroller (=ASSERT / =KONTROLL) i arbetsboken.
 * Hoppar över skyddade (redacted) celler (Zero-Leak).
 * @param {Record<string, any>} doc
 * @param {Record<string, any> | null} [evaluatedWb]
 */
export declare function collectWorkbookAssertions(doc: Record<string, any>, evaluatedWb?: Record<string, any> | null): {
    total: number;
    passed: number;
    failed: number;
    items: any[];
};
/**
 * Normaliserar och skapar en isolerad förslagsgren (`proposal`) för AI- eller teamändringar.
 * @param {Record<string, any>} _doc
 * @param {Array<Record<string, any>>} ops
 * @param {{ id?: string, title?: string, summary?: string, source?: string, author?: Record<string, any> | null }} [opts]
 */
export declare function buildProposalRecord(_doc: Record<string, any>, ops?: Array<Record<string, any>>, opts?: {
    id?: string;
    title?: string;
    summary?: string;
    source?: string;
    author?: Record<string, any> | null;
}): {
    id: string;
    title: string;
    summary: string;
    source: string;
    author: {
        id: string;
        name: string;
    } | null;
    createdAt: number;
    status: string;
    visibility: string;
    ops: Record<string, any>[];
};
/**
 * Beräknar semantisk diff för ett förslag utan att mutera originaldokumentet:
 * ändrade indata, påverkade utfall/KPI:er samt nybrutna/fixade kontroller (=ASSERT).
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} proposal
 * @param {(curDoc: any, op: any, actor?: any, options?: any) => any} applyOpFn
 * @param {{ evalOpts?: Record<string, any>, actor?: Record<string, any> }} [opts]
 */
export declare function computeProposalSemanticDiff(doc: Record<string, any>, proposal: Record<string, any>, applyOpFn: (curDoc: any, op: any, actor?: any, options?: any) => any, { evalOpts, actor }?: {
    evalOpts?: Record<string, any>;
    actor?: Record<string, any>;
}): {
    ok: boolean;
    proposedDoc: Record<string, any>;
    changedInputs: {
        sheetId: any;
        sheetName: string;
        key: string;
        label: any;
        beforeRaw: string;
        afterRaw: string;
    }[];
    impactedOutputs: {
        sheetId: any;
        sheetName: string;
        key: string;
        label: any;
        baseDisplay: string;
        proposedDisplay: string;
        delta: number;
        pct: number | null;
        direction: string;
        isKpi: boolean;
    }[];
    assertions: {
        total: number;
        beforeFailed: number;
        afterFailed: number;
        newlyBroken: any[];
        newlyFixed: any[];
    };
    headline: string;
};
