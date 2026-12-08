export declare const GOAL_STATUSES: readonly string[];
export declare const GOAL_STATUS_LABELS: Readonly<{
    not_started: "Ej påbörjat";
    on_track: "I fas";
    at_risk: "I riskzon";
    met: "Uppnått";
    exceeded: "Överträffat";
}>;
export declare const GOAL_ARK_COLUMNS: readonly {
    key: string;
    title: string;
    type: string;
    width: number;
}[];
/**
 * Extraherar trippel närvaro (`outlook_rsvp`, `qr_checkin`, `manual_confirm` samt `participants`) för en händelse.
 * @param {Record<string, unknown>} item
 * @param {{ resolveAttendance?: Function, attendanceStore?: { events?: Map<string, unknown> }, attendanceByEvent?: Map<string, unknown> | Record<string, unknown>, entraPeople?: Array<Record<string, unknown>> }} [ctx]
 */
export declare function extractItemAttendance(item: Record<string, unknown>, ctx?: {
    resolveAttendance?: Function;
    attendanceStore?: {
        events?: Map<string, unknown>;
    };
    attendanceByEvent?: Map<string, unknown> | Record<string, unknown>;
    entraPeople?: Array<Record<string, unknown>>;
}): {
    uniqueKeys: any[];
    totalCount: number;
    records: any[];
    bySource: {
        outlook_rsvp: number;
        qr_checkin: number;
        manual_confirm: number;
        declared: number;
    };
};
/**
 * Skapar en kanonisk målspecifikation (`GoalSpec`) från DSL eller objekt.
 * @param {string | Record<string, unknown>} input
 */
export declare function createGoalSpec(input: string | Record<string, unknown>): {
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
/**
 * Utvärderar ett mål ovanpå `queryDsl` + `attendance` med strikt Zero-Leak ReBAC (0 count-leak).
 * @param {string | Record<string, unknown>} goalOrDsl
 * @param {Array<Record<string, unknown>> | Record<string, unknown>} [workspaceOrItems]
 * @param {Record<string, unknown>} [ctx]
 */
export declare function evaluateGoal(goalOrDsl: string | Record<string, unknown>, workspaceOrItems?: Array<Record<string, unknown>> | Record<string, unknown>, ctx?: Record<string, unknown>): {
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
                    filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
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
            } | {
                target?: undefined;
                unit?: undefined;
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
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                kind: string;
                op: any;
                field: string;
                raw: string;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                kind: string;
                dimension: string;
                raw: string;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                kind: string;
                by: string;
                raw: string;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                kind: string;
                field: any;
                direction: string;
                raw: string;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                kind: string;
                limit: number;
                raw: string;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                kind: string;
                view: any;
                raw: string;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                kind: string;
                raw: string;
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
                        filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    kind: string;
                    op: any;
                    field: string;
                    raw: string;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    kind: string;
                    dimension: string;
                    raw: string;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    kind: string;
                    by: string;
                    raw: string;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    kind: string;
                    field: any;
                    direction: string;
                    raw: string;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    kind: string;
                    limit: number;
                    raw: string;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    kind: string;
                    view: any;
                    raw: string;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    kind: string;
                    raw: string;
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
};
/** Utvärderar flera mål i ett svep (bygger arbetsplatsindex en gång). */
export declare function evaluateGoalsBatch(goals?: any[], workspaceOrItems?: any[], ctx?: {}): ({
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
                    filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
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
            } | {
                target?: undefined;
                unit?: undefined;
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
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                kind: string;
                op: any;
                field: string;
                raw: string;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                kind: string;
                dimension: string;
                raw: string;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                kind: string;
                by: string;
                raw: string;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                kind: string;
                field: any;
                direction: string;
                raw: string;
                limit?: undefined;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                kind: string;
                limit: number;
                raw: string;
                view?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                kind: string;
                view: any;
                raw: string;
            } | {
                target?: undefined;
                unit?: undefined;
                mode?: undefined;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                kind: string;
                raw: string;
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
                        filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    kind: string;
                    op: any;
                    field: string;
                    raw: string;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    kind: string;
                    dimension: string;
                    raw: string;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    kind: string;
                    by: string;
                    raw: string;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    kind: string;
                    field: any;
                    direction: string;
                    raw: string;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    kind: string;
                    limit: number;
                    raw: string;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    kind: string;
                    view: any;
                    raw: string;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    kind: string;
                    raw: string;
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
})[];
/**
 * Projicerar ett utvärderat mål 1:1 till ett Ark-blad ("Öppna i Ark") med bevarade användarkolumner `>= 8`.
 * @param {ReturnType<typeof evaluateGoal> | string | Record<string, unknown>} goalEvalOrSpec
 * @param {Record<string, unknown> | null} [arkDocOrOpts]
 * @param {Record<string, unknown>} [maybeOpts]
 */
export declare function projectGoalToArkSheet(goalEvalOrSpec: ReturnType<typeof evaluateGoal> | string | Record<string, unknown>, arkDocOrOpts?: Record<string, unknown> | null, maybeOpts?: Record<string, unknown>): {
    ok: boolean;
    blocked: boolean;
    error: string;
    arkDoc: Record<string, unknown> | {
        kind: 'ark';
        id: string;
        title: string;
        theme: string;
        randomSeed: string;
        randomSeeds: {};
        watermark: {
            preset: string;
            text: string;
            imageUrl: string;
        };
        timer: null;
        permissions: {
            editMode: string;
        };
        people: {};
        sheetOrder: never[];
        sheets: {};
        activeSheetId: null;
        scenarios: {};
        activeScenarioId: null;
        baseScenarioId: null;
        widgets: {};
        ruleTemplates: {};
    } | null;
    sheetId: string;
    changedKeys: never[];
    binding: null;
    summaryText?: undefined;
} | {
    ok: boolean;
    blocked: boolean;
    error: null;
    arkDoc: Record<string, unknown> | {
        kind: 'ark';
        id: string;
        title: string;
        theme: string;
        randomSeed: string;
        randomSeeds: {};
        watermark: {
            preset: string;
            text: string;
            imageUrl: string;
        };
        timer: null;
        permissions: {
            editMode: string;
        };
        people: {};
        sheetOrder: never[];
        sheets: {};
        activeSheetId: null;
        scenarios: {};
        activeScenarioId: null;
        baseScenarioId: null;
        widgets: {};
        ruleTemplates: {};
    } | null;
    sheetId: string;
    binding: {
        id: string;
        sourceTool: string;
        sourceRoomId: any;
        sourceSubId: string;
        targetTool: string;
        targetRoomId: string;
        targetSubId: string;
        direction: string;
        entityMap: {};
        updatedAt: number;
    };
    changedKeys: any[];
    summaryText: string;
};
/** 1-klicks "Öppna i Ark": utvärderar mål med Zero-Leak och skapar/uppdaterar 1:1 Ark-arbetsbok. */
export declare function openGoalInArk(goalOrDsl: any, workspaceOrItems?: any[], opts?: {}): {
    ok: boolean;
    blocked: boolean;
    error: string;
    arkDoc: Record<string, unknown> | {
        kind: 'ark';
        id: string;
        title: string;
        theme: string;
        randomSeed: string;
        randomSeeds: {};
        watermark: {
            preset: string;
            text: string;
            imageUrl: string;
        };
        timer: null;
        permissions: {
            editMode: string;
        };
        people: {};
        sheetOrder: never[];
        sheets: {};
        activeSheetId: null;
        scenarios: {};
        activeScenarioId: null;
        baseScenarioId: null;
        widgets: {};
        ruleTemplates: {};
    } | null;
    sheetId: string;
    changedKeys: never[];
    binding: null;
    summaryText?: undefined;
    evaluation: {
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
                        filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    kind: string;
                    op: any;
                    field: string;
                    raw: string;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    kind: string;
                    dimension: string;
                    raw: string;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    kind: string;
                    by: string;
                    raw: string;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    kind: string;
                    field: any;
                    direction: string;
                    raw: string;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    kind: string;
                    limit: number;
                    raw: string;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    kind: string;
                    view: any;
                    raw: string;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    kind: string;
                    raw: string;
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
                            filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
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
                    } | {
                        target?: undefined;
                        unit?: undefined;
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
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        kind: string;
                        op: any;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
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
    };
} | {
    ok: boolean;
    blocked: boolean;
    error: null;
    arkDoc: Record<string, unknown> | {
        kind: 'ark';
        id: string;
        title: string;
        theme: string;
        randomSeed: string;
        randomSeeds: {};
        watermark: {
            preset: string;
            text: string;
            imageUrl: string;
        };
        timer: null;
        permissions: {
            editMode: string;
        };
        people: {};
        sheetOrder: never[];
        sheets: {};
        activeSheetId: null;
        scenarios: {};
        activeScenarioId: null;
        baseScenarioId: null;
        widgets: {};
        ruleTemplates: {};
    } | null;
    sheetId: string;
    binding: {
        id: string;
        sourceTool: string;
        sourceRoomId: any;
        sourceSubId: string;
        targetTool: string;
        targetRoomId: string;
        targetSubId: string;
        direction: string;
        entityMap: {};
        updatedAt: number;
    };
    changedKeys: any[];
    summaryText: string;
    evaluation: {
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
                        filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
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
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    kind: string;
                    op: any;
                    field: string;
                    raw: string;
                    dimension?: undefined;
                    by?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    kind: string;
                    dimension: string;
                    raw: string;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    kind: string;
                    by: string;
                    raw: string;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    kind: string;
                    field: any;
                    direction: string;
                    raw: string;
                    limit?: undefined;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    kind: string;
                    limit: number;
                    raw: string;
                    view?: undefined;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    kind: string;
                    view: any;
                    raw: string;
                } | {
                    target?: undefined;
                    unit?: undefined;
                    mode?: undefined;
                    op?: undefined;
                    dimension?: undefined;
                    by?: undefined;
                    field?: undefined;
                    direction?: undefined;
                    limit?: undefined;
                    view?: undefined;
                    kind: string;
                    raw: string;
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
                            filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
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
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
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
                    } | {
                        target?: undefined;
                        unit?: undefined;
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
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        kind: string;
                        op: any;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                    } | {
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                        dimension?: undefined;
                        by?: undefined;
                        field?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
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
    };
};
