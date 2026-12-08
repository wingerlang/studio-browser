export declare const START_FILTER_CHIPS: readonly {
    id: string;
    label: string;
}[];
export declare const ROLE_PRESETS: Readonly<{
    chef: Readonly<{
        id: "chef";
        label: "Chef";
        description: "Fokus på beslut, vikt, teamets flaskhalsar & ekonomi.";
        defaultChips: string[];
        widgets: string[];
    }>;
    konsult: Readonly<{
        id: "konsult";
        label: "Konsult";
        description: "Dagens möten, egna leveranser & tightast deadline först.";
        defaultChips: string[];
        widgets: string[];
    }>;
    hr: Readonly<{
        id: "hr";
        label: "HR";
        description: "Onboarding, blockerade beroenden & delningskontroll.";
        defaultChips: string[];
        widgets: string[];
    }>;
}>;
/**
 * Läser dagens möten från lokal Outlook delta-cache (<20 ms) med strikt privatskydd
 * och matchar varje möte via `iCalUId` mot bundet Koncept.
 */
export declare function buildTodayCalendarStrip(calendarCache: any, graph: any, viewerPrincipalId: any, { dayIso, now, isSharedOfficeCalendar, sharedAllowedPrincipalIds, directory, labelRegistry, audienceView }?: {
    audienceView?: boolean | undefined;
    dayIso?: null | undefined;
    directory?: null | undefined;
    isSharedOfficeCalendar?: boolean | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
    sharedAllowedPrincipalIds?: never[] | undefined;
}): {
    blocked: boolean;
    dayIso: any;
    events: {
        externalId: any;
        iCalUId: any;
        subject: any;
        startsAt: any;
        endsAt: any;
        location: any;
        isPrivateInCalendar: boolean;
        boundConceptId: any;
        boundConceptTitle: any;
        actionLabel: string;
    }[];
    visibleCount: number;
    stale: boolean;
    syncRecommended: boolean;
};
/**
 * Bygger komplett, zero-leak view-model för Startvyn utifrån roll-preset, aktiva chips, sökning och kalender-cache.
 */
export declare function buildStartViewModel({ query, activeChips, sortBy, preset, customWidgets, nodes, sourceDocs, legacyRecords, actions, unlockedActionIds, calendarCache, graph, viewerPrincipalId, dayIso, statsCards, sharingOverview, directory, labelRegistry, audienceView, now }?: {
    actions?: never[] | undefined;
    activeChips?: never[] | undefined;
    audienceView?: boolean | undefined;
    calendarCache?: null | undefined;
    customWidgets?: null | undefined;
    dayIso?: null | undefined;
    directory?: null | undefined;
    graph?: null | undefined;
    labelRegistry?: null | undefined;
    legacyRecords?: never[] | undefined;
    nodes?: never[] | undefined;
    now?: number | undefined;
    preset?: string | undefined;
    query?: string | undefined;
    sharingOverview?: null | undefined;
    sortBy?: string | undefined;
    sourceDocs?: never[] | undefined;
    statsCards?: never[] | undefined;
    unlockedActionIds?: never[] | undefined;
    viewerPrincipalId?: string | undefined;
}): {
    query: string;
    activeChips: any[];
    sortBy: string;
    preset: string;
    presetLabel: any;
    gridModules: any[];
    pinned: any[];
    nodes: any[];
    actionLanes: {
        actionable: any[];
        unlocked: any[];
        waiting: any[];
        done: any[];
    };
    visibleActionModes: string[];
    todayOutlook: {
        blocked: boolean;
        dayIso: any;
        events: {
            externalId: any;
            iCalUId: any;
            subject: any;
            startsAt: any;
            endsAt: any;
            location: any;
            isPrivateInCalendar: boolean;
            boundConceptId: any;
            boundConceptTitle: any;
            actionLabel: string;
        }[];
        visibleCount: number;
        stale: boolean;
        syncRecommended: boolean;
    };
    statsCards: any[];
    sharingItems: any;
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
    } | null;
};
/**
 * Renderar tillgänglig, XSS-säker HTML för Concept Startvy.
 */
export declare function renderStartViewMarkup(vm: any): string;
/**
 * Skapar reaktiv controller för Concept Startvy (fungerar både headless i tester och monterad i DOM).
 */
export declare function createStartViewController(options?: {}): {
    getViewModel: () => {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    setQuery(q: any): {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    toggleChip: (chipId: any) => {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    setSortBy(sortBy: any): {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    setPreset: (presetId: any, { resetChips }?: {
        resetChips?: boolean | undefined;
    }) => {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    setCustomWidgets(widgets: any): {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    update(patch?: {}): {
        query: string;
        activeChips: any[];
        sortBy: string;
        preset: string;
        presetLabel: any;
        gridModules: any[];
        pinned: any[];
        nodes: any[];
        actionLanes: {
            actionable: any[];
            unlocked: any[];
            waiting: any[];
            done: any[];
        };
        visibleActionModes: string[];
        todayOutlook: {
            blocked: boolean;
            dayIso: any;
            events: {
                externalId: any;
                iCalUId: any;
                subject: any;
                startsAt: any;
                endsAt: any;
                location: any;
                isPrivateInCalendar: boolean;
                boundConceptId: any;
                boundConceptTitle: any;
                actionLabel: string;
            }[];
            visibleCount: number;
            stale: boolean;
            syncRecommended: boolean;
        };
        statsCards: any[];
        sharingItems: any;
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
        } | null;
    };
    render: () => string;
    mount: (el: any) => void;
    subscribe(fn: any): () => boolean;
};
