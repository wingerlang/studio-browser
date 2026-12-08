import { GOAL_ACCESS_ERROR } from '../ark/goalFormulas.mjs';
export { GOAL_ACCESS_ERROR };
/** Returnerar `true` om funktionsnamnet tillhör workspace-/målformlerna. */
export declare function isWorkspaceGraphFormulaName(rawName: any): boolean;
/**
 * Utvärderar `LINS`/`LENS`, `HÄNDELSER`/`EVENTS` eller `DELTAGARE`/`PARTICIPANTS`/`ATTENDEES`
 * inifrån `evaluateGraphExpression` med Zero-Leak ReBAC (`#ÅTKOMST!`).
 * @param {string} fnName
 * @param {Array<unknown>} argSlices
 * @param {(idx: number) => unknown} evalArgVal
 * @param {Record<string, unknown>} ctx
 * @param {{ GraphBlockedError?: any, GraphRefError?: any, blockedLabel?: string }} [errorClasses]
 */
export declare function evalWorkspaceGraphFormula(fnName: string, argSlices: Array<unknown> | undefined, evalArgVal: (idx: number) => unknown, ctx?: Record<string, unknown>, errorClasses?: {
    GraphBlockedError?: any;
    GraphRefError?: any;
    blockedLabel?: string;
}): string | number | {
    __table: boolean;
    headers: string[];
    rows: any;
    cols: number;
    tableRows: any;
    objects: any;
    matrix: any;
    values: any;
};
/**
 * Löser upp en Concept-DSL-vy (`{{vy:...}}`) mot grafkontexten med Zero-Leak ReBAC.
 * @param {string} dslString
 * @param {Record<string, unknown>} [ctx]
 */
export declare function resolveWorkspaceDslForGraph(dslString: string, ctx?: Record<string, unknown>): {
    view?: undefined;
    ok: boolean;
    blocked: boolean;
    error: string;
    count: number;
    items: never[];
    totalCount?: undefined;
    goal?: undefined;
} | {
    ok: boolean;
    blocked: boolean;
    error: null;
    count: number;
    totalCount: number;
    items: Record<string, any>[];
    goal: {
        target: number | undefined;
        current: number;
        unit: string;
        pct: number;
        met: boolean;
    } | null;
    view: any;
};
/**
 * Löser upp ett mål (`{{mål:...}}`) mot grafkontexten med Zero-Leak ReBAC.
 * @param {string | Record<string, unknown>} goalOrDsl
 * @param {Record<string, unknown>} [ctx]
 */
export declare function evaluateGoalForGraph(goalOrDsl: string | Record<string, unknown>, ctx?: Record<string, unknown>): {
    ok: boolean;
    allowed: boolean;
    blocked: boolean;
    redacted: boolean;
    error: string;
    goal: {
        id: any;
        title: string;
        dsl: string;
    };
    current: number;
    target: number;
    remaining: number;
    pct: number;
    rawPct: number;
    eventCount: number;
    uniqueParticipants: number;
    totalParticipants: number;
    unit: string;
    met: boolean;
    status: string;
    statusLabel: string;
    summaryText: string;
    milestones: never[];
    events: never[];
    participantDetails: never[];
    dslResult: null;
    provenance: {
        evaluatedAt: string;
        timezone: string;
        zeroLeakApplied: boolean;
    };
} | {
    ok: boolean;
    allowed: boolean;
    blocked: boolean;
    redacted: boolean;
    error: null;
    goal: {
        id: string;
        title: string;
        dsl: string;
        target: number;
        unit: string;
        metric: string;
        milestones: ({
            id: string;
            label: string;
            target: number;
            unit: string;
            dueAt: any;
        } | null)[];
        dueAt: {} | null;
        conceptId: {} | null;
        ownerPrincipalId: {} | null;
        visibilityPartition: string;
        security: object | null;
        hidden: boolean;
        tags: any[];
        collectionIds: any[];
    };
    current: number;
    target: number;
    remaining: number;
    unit: string;
    pct: number;
    rawPct: number;
    met: boolean;
    status: string;
    statusLabel: "Ej påbörjat" | "I fas" | "I riskzon" | "Uppnått" | "Överträffat";
    eventCount: number;
    uniqueParticipants: number;
    totalParticipants: number;
    summaryText: string;
    milestones: {
        id?: string | undefined;
        label?: string | undefined;
        target?: number | undefined;
        unit?: string | undefined;
        dueAt?: any;
        current: number;
        pct: number;
        met: boolean;
        remaining: number;
    }[];
    events: {
        id: string;
        title: string;
        dateIso: string;
        occurredAt: any;
        itemType: string;
        sourceKind: string;
        status: string;
        conceptId: any;
        uniqueParticipants: any;
        totalParticipants: any;
        participants: any;
        attendanceBreakdown: any;
        webLink: any;
        ownerPrincipalId: any;
        visibilityPartition: any;
        hidden: boolean;
        redacted: boolean;
        senderName: any;
        createdBy: any;
        provenance: any;
        meta: any;
    }[];
    participantDetails: any[];
    dslResult: {
        ast: {
            layer: number;
            raw: string;
            normalized: string;
            filter: {
                raw: string;
                groups: {
                    mineOnly: null;
                    unbound: null;
                    recurring: null;
                    unread: null;
                    hasAttachment: null;
                }[];
                chips: any[];
            };
            pipes: never[];
            rule: {
                kind: string;
                raw: string;
                whenRaw: string;
                thenRaw: string;
                when: import("../types/core.mjs").FacilitateCondition & {
                    filter?: ReturnType<typeof import("../core/dslGrammar.mjs").parseDslFilter>;
                    widget?: string;
                };
                actions: string[];
            };
        } | {
            layer: number;
            raw: string;
            normalized: string;
            filter: {
                raw: string;
                groups: {
                    mineOnly: null;
                    unbound: null;
                    recurring: null;
                    unread: null;
                    hasAttachment: null;
                }[];
                chips: any[];
            };
            pipes: ({
                kind: string;
                target: number;
                unit: string;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                mode?: undefined;
            } | {
                kind: string;
                mode: string;
                field: null;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                unit?: undefined;
            } | {
                kind: string;
                mode: string;
                field: string;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                unit?: undefined;
            } | {
                kind: string;
                op: any;
                field: string;
                raw: string;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                kind: string;
                dimension: string;
                raw: string;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                kind: string;
                by: string;
                raw: string;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                kind: string;
                field: any;
                direction: string;
                raw: string;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                kind: string;
                limit: number;
                raw: string;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                kind: string;
                view: any;
                raw: string;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                kind: string;
                raw: string;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            })[];
            rule: null;
        };
        translated: {
            raw: string;
            dsl: string;
            usedPlainSwedish: boolean;
            chips: any;
            freeTerms: any[];
            pipes: string[];
            explanation: string;
            ast: {
                layer: number;
                raw: string;
                normalized: string;
                filter: {
                    raw: string;
                    groups: {
                        mineOnly: null;
                        unbound: null;
                        recurring: null;
                        unread: null;
                        hasAttachment: null;
                    }[];
                    chips: any[];
                };
                pipes: never[];
                rule: {
                    kind: string;
                    raw: string;
                    whenRaw: string;
                    thenRaw: string;
                    when: import("../types/core.mjs").FacilitateCondition & {
                        filter?: ReturnType<typeof import("../core/dslGrammar.mjs").parseDslFilter>;
                        widget?: string;
                    };
                    actions: string[];
                };
            } | {
                layer: number;
                raw: string;
                normalized: string;
                filter: {
                    raw: string;
                    groups: {
                        mineOnly: null;
                        unbound: null;
                        recurring: null;
                        unread: null;
                        hasAttachment: null;
                    }[];
                    chips: any[];
                };
                pipes: ({
                    kind: string;
                    target: number;
                    unit: string;
                    raw: string;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    mode?: undefined;
                } | {
                    kind: string;
                    mode: string;
                    field: null;
                    raw: string;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    target?: undefined;
                    unit?: undefined;
                } | {
                    kind: string;
                    mode: string;
                    field: string;
                    raw: string;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    target?: undefined;
                    unit?: undefined;
                } | {
                    kind: string;
                    op: any;
                    field: string;
                    raw: string;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                } | {
                    op?: undefined;
                    kind: string;
                    dimension: string;
                    raw: string;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                } | {
                    op?: undefined;
                    dimension?: undefined;
                    kind: string;
                    by: string;
                    raw: string;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                } | {
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    kind: string;
                    field: any;
                    direction: string;
                    raw: string;
                    limit?: undefined;
                    view?: undefined;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                } | {
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    kind: string;
                    limit: number;
                    raw: string;
                    view?: undefined;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                } | {
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    kind: string;
                    view: any;
                    raw: string;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                } | {
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    kind: string;
                    raw: string;
                    target?: undefined;
                    mode?: undefined;
                    unit?: undefined;
                })[];
                rule: null;
            };
        } | null;
        items: Record<string, any>[];
        totalCount: number;
        count: number;
        aggregate: {
            op: any;
            field: any;
            value: number;
        } | null;
        goal: {
            target: number | undefined;
            current: number;
            unit: string;
            pct: number;
            met: boolean;
        } | null;
        groups: {
            key: any;
            count: any;
            items: any;
        }[] | null;
        buckets: {
            key: any;
            count: any;
            items: any;
        }[] | null;
        view: any;
        limit: number | null | undefined;
        redactedStubs: {
            id: string;
            kind: string;
            appType: any;
            redacted: boolean;
            labelHint: any;
        }[];
        elapsedMs: number;
    };
    provenance: {
        evaluatedAt: string;
        dsl: string;
        timezone: string;
        zeroLeakApplied: boolean;
    };
} | {
    ok: boolean;
    allowed: boolean;
    blocked: boolean;
    error: string;
    current: number;
    target: number;
};
