/**
 * Renderar hela Concept Hub som ren DOM (noll innerHTML).
 * @param {Document} doc
 * @param {ReturnType<typeof import('./conceptHub.mjs').buildConceptHubModel>} vm
 * @param {{ bindingItemId?: string | null, themeMode?: 'dark' | 'light' }} [uiState]
 */
export declare function renderConceptHubDom(doc: Document, vm: ReturnType<typeof import('./conceptHub.mjs').buildConceptHubModel>, uiState?: {
    bindingItemId?: string | null;
    themeMode?: 'dark' | 'light';
}): any;
/**
 * Monterar Concept Hub i ett DOM-element med full eventhantering och noll innerHTML.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {Record<string, unknown>} [controllerOrOpts]
 */
export declare function mountConceptHubView(mountEl: HTMLElement | ShadowRoot | null, controllerOrOpts?: Record<string, unknown>): {
    controller: {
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: null;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
                    } | {
                        kind: string;
                        mode: string;
                        field: string;
                        raw: string;
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        op?: undefined;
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
                        unit?: undefined;
                        mode?: undefined;
                    } | {
                        kind: string;
                        dimension: string;
                        raw: string;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        kind: string;
                        by: string;
                        raw: string;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        kind: string;
                        field: any;
                        direction: string;
                        raw: string;
                        limit?: undefined;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        kind: string;
                        limit: number;
                        raw: string;
                        view?: undefined;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        kind: string;
                        view: any;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
                    } | {
                        dimension?: undefined;
                        by?: undefined;
                        direction?: undefined;
                        limit?: undefined;
                        view?: undefined;
                        kind: string;
                        raw: string;
                        target?: undefined;
                        unit?: undefined;
                        mode?: undefined;
                        field?: undefined;
                        op?: undefined;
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
    setThemeMode(mode: any): void;
    render: () => void;
    destroy(): void;
};
/** Öppnar Concept Hub i en tillgänglig modal från Studio / Startvy. */
export declare function openConceptHubModal(hostEl: any, opts?: {}): {
    close: () => void;
    view: {
        controller: {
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: null;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
                        } | {
                            kind: string;
                            mode: string;
                            field: string;
                            raw: string;
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            op?: undefined;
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
                            unit?: undefined;
                            mode?: undefined;
                        } | {
                            kind: string;
                            dimension: string;
                            raw: string;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            kind: string;
                            by: string;
                            raw: string;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            kind: string;
                            field: any;
                            direction: string;
                            raw: string;
                            limit?: undefined;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            kind: string;
                            limit: number;
                            raw: string;
                            view?: undefined;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            kind: string;
                            view: any;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
                        } | {
                            dimension?: undefined;
                            by?: undefined;
                            direction?: undefined;
                            limit?: undefined;
                            view?: undefined;
                            kind: string;
                            raw: string;
                            target?: undefined;
                            unit?: undefined;
                            mode?: undefined;
                            field?: undefined;
                            op?: undefined;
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
        setThemeMode(mode: any): void;
        render: () => void;
        destroy(): void;
    };
} | null;
