import { isDemoHubItem, isPrivateHubItem, sanitizeHubItemForAudience } from './conceptHubSections.mjs';
export { isDemoHubItem, isPrivateHubItem, sanitizeHubItemForAudience };
export declare const DAY1_MAX_START_CARDS = 3;
export declare const CONCEPT_HUB_TABS: any;
export declare const SIGNAL_SCOPE_OPTIONS: any;
export declare const SIGNAL_STATUS_OPTIONS: any;
export declare const CONCEPT_HUB_QUICK_CHIPS: any;
export declare const AUDIENCE_VIEW_COPY: Readonly<{
    buttonLabel: "Dela skärm tryggt";
    activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
    inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
}>;
/** Synkroniserar klickbara filterchips 1:1 från en Concept-DSL-sträng. */
export declare function syncHubChipsFromDsl(dsl?: string): {
    chips: any[];
    freeText: string;
    pipes: string[];
    normalizedDsl: string;
    dsl: string;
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
};
/**
 * Växlar ett filterchip (eller DSL-token) 1:1 i en Concept-DSL-sträng och bevarar övriga chips, fritext och pipes.
 * @param {string} [currentDsl]
 * @param {string | { dslToken?: string, raw?: string }} [chipOrToken]
 */
export declare function toggleHubChipInDsl(currentDsl?: string, chipOrToken?: string | {
    dslToken?: string;
    raw?: string;
}): string;
/**
 * Bygger komplett, Zero-Leak Concept Hub-vy-modell i vardagssvenska med 4 flikar,
 * 1:1 DSL-chips, <>-växel, max 3 Dag-1-startkort & "Dela skärm tryggt" (Audience View).
 * @param {Record<string, unknown>} [opts]
 */
export declare function buildConceptHubModel(opts?: Record<string, unknown>): {
    activeTab: string;
    tabs: any;
    dsl: string;
    rawQuery: string;
    plainTranslation: {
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
    };
    parsedDsl: {
        chips: any[];
        freeText: string;
        pipes: string[];
        normalizedDsl: string;
        dsl: string;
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
    };
    chips: any[];
    completions: any[];
    advancedDslMode: boolean;
    audienceView: boolean;
    audienceCopy: Readonly<{
        buttonLabel: "Dela skärm tryggt";
        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
    }>;
    showAllCards: boolean;
    day1Limit: number;
    startCards: any;
    visibleCards: any;
    allCardsCount: any;
    hiddenCardCount: number;
    tabCounts: {
        today: number;
        concepts: number;
        signals: number;
        loose: number;
    };
    cadence: {
        todayIso: string;
        weekStartDate: string;
        weekEndDate: string;
        overdue: any[];
        today: any[];
        thisWeek: any[];
        rituals: any[];
        musts: any[];
        counts: {
            overdue: number;
            today: number;
            thisWeek: number;
            rituals: number;
            total: number;
        };
    };
    goals: {
        id: any;
        cardKind: string;
        title: string;
        dsl: string;
        current: number;
        target: number;
        pct: number;
        uniqueParticipants: number;
        totalParticipants: number;
        summaryText: string;
        compactBadge: string;
        statusLabel: string;
        canOpenInArk: boolean;
        canExportProof: boolean;
        proofExportModes: string[];
    }[];
    concepts: any;
    smartViews: {
        id: any;
        name: any;
        description: any;
        dsl: any;
        pinned: boolean;
    }[];
    signals: {
        effectiveScope: any;
        privateLocked: boolean;
        statusFilter: string;
        counts: {
            office: number;
            private: number;
            all: number;
        };
        cards: {
            id: any;
            sourceObjectId: any;
            cardKind: string;
            title: string;
            subtitle: string;
            partition: string;
            partitionLabel: "Delat" | "Kontoret" | "Privat";
            curationStatus: string;
            curationStatusLabel: any;
            occurredAt: string;
            tags: any[];
            suggestions: {
                ruleId: any;
                ruleName: any;
                state: any;
                label: any;
                canAccept: boolean;
                canRevert: boolean;
            }[];
            appliedByRuleIds: any[];
        }[];
    };
    loose: any[];
    dslResult: {
        totalCount: number;
        count: number;
        elapsedMs: number;
    };
    entityPortals: {
        entityKey: import("../types/core.mjs").EntityKey;
        kind: import("../types/core.mjs").EntityKind;
        title: string;
        subtitle: string;
        badge?: string | null;
        confidential?: boolean;
        icon: string;
        tone: string;
    }[];
    directAnswer: Record<string, unknown> | null;
    lastProofExport: {} | null;
    lastArkExport: {} | null;
};
/**
 * Skapar reaktiv headless + DOM-klar controller för Concept Hub (T-1800).
 * @param {Record<string, unknown>} [options]
 */
export declare function createConceptHubController(options?: Record<string, unknown>): {
    getViewModel: () => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    setTab: (tabId: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    setQuery: (q: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    setDsl: (dsl: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    toggleChip: (tok: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    removePlainChip: (tokOrId: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    toggleDslMode: (force: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    toggleAudienceView: (force: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    setSignalScope: (scope: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    setSignalStatus: (status: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    setShowAllCards: (showAll: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    selectSmartView(lensId: any): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    acceptRuleSuggestion(objectId: any, ruleId: any): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    revertRuleApplication(objectId: any, ruleId: any): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    bindLooseToConcept(itemId: any, conceptId: any, bindOpts?: {}): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    promoteConcept(nodeId: any): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    openGoalInArk(goalId: any): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    exportGoalProofReport(goalId: any, mode?: string): {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    update: (patch: any) => {
        activeTab: string;
        tabs: any;
        dsl: string;
        rawQuery: string;
        plainTranslation: {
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
        };
        parsedDsl: {
            chips: any[];
            freeText: string;
            pipes: string[];
            normalizedDsl: string;
            dsl: string;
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
        };
        chips: any[];
        completions: any[];
        advancedDslMode: boolean;
        audienceView: boolean;
        audienceCopy: Readonly<{
            buttonLabel: "Dela skärm tryggt";
            activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
            inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
        }>;
        showAllCards: boolean;
        day1Limit: number;
        startCards: any;
        visibleCards: any;
        allCardsCount: any;
        hiddenCardCount: number;
        tabCounts: {
            today: number;
            concepts: number;
            signals: number;
            loose: number;
        };
        cadence: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
        };
        goals: {
            id: any;
            cardKind: string;
            title: string;
            dsl: string;
            current: number;
            target: number;
            pct: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
            compactBadge: string;
            statusLabel: string;
            canOpenInArk: boolean;
            canExportProof: boolean;
            proofExportModes: string[];
        }[];
        concepts: any;
        smartViews: {
            id: any;
            name: any;
            description: any;
            dsl: any;
            pinned: boolean;
        }[];
        signals: {
            effectiveScope: any;
            privateLocked: boolean;
            statusFilter: string;
            counts: {
                office: number;
                private: number;
                all: number;
            };
            cards: {
                id: any;
                sourceObjectId: any;
                cardKind: string;
                title: string;
                subtitle: string;
                partition: string;
                partitionLabel: "Delat" | "Kontoret" | "Privat";
                curationStatus: string;
                curationStatusLabel: any;
                occurredAt: string;
                tags: any[];
                suggestions: {
                    ruleId: any;
                    ruleName: any;
                    state: any;
                    label: any;
                    canAccept: boolean;
                    canRevert: boolean;
                }[];
                appliedByRuleIds: any[];
            }[];
        };
        loose: any[];
        dslResult: {
            totalCount: number;
            count: number;
            elapsedMs: number;
        };
        entityPortals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        directAnswer: Record<string, unknown> | null;
        lastProofExport: {} | null;
        lastArkExport: {} | null;
    };
    subscribe(fn: any): () => boolean;
};
