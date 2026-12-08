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
    docId?: undefined;
    rangeName?: undefined;
    sheetId?: undefined;
    docTitle?: undefined;
    ok: boolean;
    blocked: boolean;
    error: string;
    docRec?: undefined;
    sheetName?: undefined;
    cellKey?: undefined;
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
        docId?: undefined;
        value?: undefined;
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
        unit?: undefined;
        target?: undefined;
        docId?: undefined;
        title?: undefined;
        label?: undefined;
        sheetId?: undefined;
        chartType?: undefined;
        range?: undefined;
        cellKey?: undefined;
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
        dataset?: undefined;
        isArkNumeric?: undefined;
    } | {
        title?: undefined;
        chartType?: undefined;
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
        dataset?: undefined;
        isArkNumeric?: undefined;
    } | {
        unit?: undefined;
        target?: undefined;
        docId?: undefined;
        value?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        label?: undefined;
        sheetId?: undefined;
        dirty?: undefined;
        range?: undefined;
        cellKey?: undefined;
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
        isArkNumeric?: undefined;
    } | {
        unit?: undefined;
        target?: undefined;
        value?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        label?: undefined;
        dirty?: undefined;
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
        isArkNumeric?: undefined;
    } | {
        unit?: undefined;
        target?: undefined;
        docId?: undefined;
        title?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        label?: undefined;
        sheetId?: undefined;
        chartType?: undefined;
        range?: undefined;
        cellKey?: undefined;
        baseValue?: undefined;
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
