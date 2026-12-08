import { createNotesSandboxSession, deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken, resolveArkCellTarget } from './livingProseSandbox.mjs';
export { createNotesSandboxSession, deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken, resolveArkCellTarget };
export type MiniChartDataset = {
    labels?: string[];
    series?: Array<{
        color?: string;
        values?: number[];
    }>;
    isEmpty?: boolean;
};
/**
 * @typedef {{ labels?: string[], series?: Array<{ color?: string, values?: number[] }>, isEmpty?: boolean }} MiniChartDataset
 */
/**
 * Bygger en ren SVG-DOM-nod för ett mini-diagram i Notes (utan innerHTML-tilldelning).
 * @param {MiniChartDataset | null} dataset
 * @param {{ type?: string, title?: string, width?: number, height?: number, documentObj?: Document }} [opts]
 */
export declare function renderMiniChartSvgDom(dataset: MiniChartDataset | null, { type, title, width, height, documentObj }?: {
    type?: string;
    title?: string;
    width?: number;
    height?: number;
    documentObj?: Document;
}): any;
/**
 * Kopplar levande prosa, sandlådeutvärdering, mini-diagram och 1-klicks `"Skicka som Ark-förslag"` till `<emergens-notes>`.
 * Använder enbart DOM-nodskapande utan innerHTML-tilldelning.
 */
export declare function attachLivingProseController(el: any, opts?: {}): {
    session: {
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
            label?: undefined;
            target?: undefined;
            title?: undefined;
            unit?: undefined;
            docId?: undefined;
            sheetId?: undefined;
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
            value?: undefined;
            label?: undefined;
            target?: undefined;
            unit?: undefined;
            step?: undefined;
            min?: undefined;
            max?: undefined;
            docId?: undefined;
            sheetId?: undefined;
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
            dirty?: undefined;
            isArkNumeric?: undefined;
        } | {
            value?: undefined;
            label?: undefined;
            target?: undefined;
            unit?: undefined;
            step?: undefined;
            min?: undefined;
            max?: undefined;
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
            label?: undefined;
            target?: undefined;
            title?: undefined;
            unit?: undefined;
            step?: undefined;
            min?: undefined;
            max?: undefined;
            docId?: undefined;
            sheetId?: undefined;
            range?: undefined;
            cellKey?: undefined;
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
    resolveTokenForRender: (raw: any) => {
        label?: undefined;
        target?: undefined;
        title?: undefined;
        unit?: undefined;
        docId?: undefined;
        sheetId?: undefined;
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
        value?: undefined;
        label?: undefined;
        target?: undefined;
        unit?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        docId?: undefined;
        sheetId?: undefined;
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
        dirty?: undefined;
        isArkNumeric?: undefined;
    } | {
        value?: undefined;
        label?: undefined;
        target?: undefined;
        unit?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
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
        label?: undefined;
        target?: undefined;
        title?: undefined;
        unit?: undefined;
        step?: undefined;
        min?: undefined;
        max?: undefined;
        docId?: undefined;
        sheetId?: undefined;
        range?: undefined;
        cellKey?: undefined;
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
    syncDom: (rootNode: any) => void;
    syncChartsInRoot: (rootNode?: any) => void;
    syncSandboxBar: (rootNode?: any) => void;
    sendProposals: (optsArg: any) => Promise<{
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
};
