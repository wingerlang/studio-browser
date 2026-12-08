import { deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken } from '../../suite/conceptChipsTokens.mjs';
export { deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken };
export declare function fmtLivingNumber(n: any, maxDecimals?: number): string;
/**
 * Löser upp en Ark-referens (`Ark@Doc!B4`, `Ark@Doc@Range`, `[[ref:ark:...]]`, `ref:ark:...`)
 * mot tillgängliga dokument med behörighets- och redacted-kontroll (Zero-Leak).
 * @param {string} targetRaw
 * @param {Array<Record<string, unknown>>} rawDocs
 * @param {{ actor?: Record<string, unknown> | null }} [opts]
 */
export declare function resolveArkCellTarget(targetRaw: string, rawDocs?: Array<Record<string, unknown>>, { actor }?: {
    actor?: Record<string, unknown> | null;
}): {
    rangeName?: undefined;
    docId?: undefined;
    sheetId?: undefined;
    docTitle?: undefined;
    sheetName?: undefined;
    cellKey?: undefined;
    ok: boolean;
    blocked: boolean;
    error: string;
    docRec?: undefined;
    isSingle?: undefined;
    rangeStr?: undefined;
    isFormula?: undefined;
    baseRaw?: undefined;
    baseValue?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    blocked: boolean;
    docRec: any;
    docId: any;
    docTitle: string;
    sheetId: any;
    sheetName: string;
    cellKey: string;
    isSingle: boolean;
    rangeStr: string;
    rangeName: string;
    isFormula: boolean;
    baseRaw: string;
    baseValue: number;
};
/**
 * Skapar en isolerad sandlådesession för levande prosa i Notes.
 * Muterar aldrig käll-Arket — räknar om nedströmsceller, konsekvenstext och mini-diagram lokalt.
 */
export declare function createNotesSandboxSession({ getSourceDocs, getConstants, getStreams, getEntraDoc, getActor, onChange, onSendProposal }?: {
    getActor?: (() => null) | undefined;
    getConstants?: (() => never[]) | undefined;
    getEntraDoc?: (() => null) | undefined;
    getSourceDocs?: (() => never[]) | undefined;
    getStreams?: (() => never[]) | undefined;
    onChange?: null | undefined;
    onSendProposal?: null | undefined;
}): {
    setValue: (targetOrToken: any, nextValue: any) => {
        value?: undefined;
        docId?: undefined;
        sheetId?: undefined;
        cellKey?: undefined;
        baseValue?: undefined;
        ok: boolean;
        blocked: boolean;
        error: string | undefined;
    } | {
        error?: undefined;
        blocked?: undefined;
        ok: boolean;
        docId: any;
        sheetId: any;
        cellKey: string;
        value: number;
        baseValue: number;
    };
    reset: () => boolean;
    hasOverrides: () => boolean;
    getOverrides: () => {
        docId: string;
        docTitle: string;
        sheetId: string;
        cellKey: string;
        value: number;
        raw: string;
        baseRaw: string;
        baseValue: number;
        label: string;
    }[];
    getOverride: (docId: any, sheetId: any, cellKeyArg: any) => {
        docId: string;
        docTitle: string;
        sheetId: string;
        cellKey: string;
        value: number;
        raw: string;
        baseRaw: string;
        baseValue: number;
        label: string;
    } | null;
    getSandboxedArkDoc: (docId: any) => any;
    getSandboxedDocsList: () => {
        id: string;
        state: any;
        access: any;
    }[];
    resolveToken: (rawToken: any) => {
        title?: undefined;
        target?: undefined;
        unit?: undefined;
        label?: undefined;
        docId?: undefined;
        sheetId?: undefined;
        cellKey?: undefined;
        range?: undefined;
        baseValue?: undefined;
        kind: string;
        ok: boolean;
        blocked: boolean;
        value: number;
        display: string | undefined;
        min: number;
        max: number;
        step: number;
        dirty: boolean;
        chartType?: undefined;
        dataset?: undefined;
        isArkNumeric?: undefined;
    } | {
        title?: undefined;
        range?: undefined;
        kind: string;
        ok: boolean;
        blocked: boolean;
        docId: any;
        sheetId: any;
        cellKey: string | undefined;
        target: string;
        value: number | undefined;
        baseValue: number | undefined;
        dirty: boolean;
        min: number;
        max: number;
        step: number;
        unit: string;
        label: string;
        display: string;
        chartType?: undefined;
        dataset?: undefined;
        isArkNumeric?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        value?: undefined;
        label?: undefined;
        docId?: undefined;
        sheetId?: undefined;
        cellKey?: undefined;
        range?: undefined;
        baseValue?: undefined;
        kind: string;
        ok: boolean;
        blocked: boolean;
        chartType: string;
        title: string;
        dataset: {
            labels: never[];
            series: never[];
            min: number;
            max: number;
            sumFirst: number;
            isEmpty: boolean;
        };
        display: string | undefined;
        dirty?: undefined;
        isArkNumeric?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        value?: undefined;
        label?: undefined;
        cellKey?: undefined;
        baseValue?: undefined;
        kind: string;
        ok: boolean;
        blocked: boolean;
        docId: any;
        sheetId: any;
        range: string | undefined;
        chartType: string;
        title: string;
        dataset: Record<string, any>;
        display: string;
        dirty?: undefined;
        isArkNumeric?: undefined;
    } | {
        title?: undefined;
        target?: undefined;
        unit?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        label?: undefined;
        docId?: undefined;
        sheetId?: undefined;
        cellKey?: undefined;
        range?: undefined;
        baseValue?: undefined;
        chartType?: undefined;
        dataset?: undefined;
        kind: string;
        ok: boolean;
        blocked: boolean;
        value: any;
        display: string;
        dirty: boolean;
        isArkNumeric: boolean;
    } | null;
    buildProposals: ({ title, author }?: {
        author?: null | undefined;
        title?: string | undefined;
    }) => {
        arkDocId: any;
        docTitle: string;
        diff: {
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
        op: {
            type: string;
            id: string;
            title: string;
            summary: string;
            source: string;
            author: {
                id: string;
                name: string;
            };
            ops: {
                type: string;
                sheetId: any;
                changes: any;
            }[];
        };
    }[];
    sendProposals: (opts?: {}) => Promise<{
        ok: boolean;
        sent: never[];
        error: string;
    } | {
        error?: undefined;
        ok: boolean;
        sent: {
            arkDocId: any;
            docTitle: string;
            diff: {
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
            op: {
                type: string;
                id: string;
                title: string;
                summary: string;
                source: string;
                author: {
                    id: string;
                    name: string;
                };
                ops: {
                    type: string;
                    sheetId: any;
                    changes: any;
                }[];
            };
        }[];
    }>;
    getSnapshot: () => {
        active: boolean;
        count: number;
        headline: string;
        overrides: {
            docId: string;
            docTitle: string;
            sheetId: string;
            cellKey: string;
            value: number;
            raw: string;
            baseRaw: string;
            baseValue: number;
            label: string;
        }[];
    };
};
