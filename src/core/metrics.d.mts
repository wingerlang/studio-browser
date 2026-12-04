/**
 * Beräknar mötestid vs fokustid utifrån behörighetsprojicerad lokal kalendercache.
 * Slår ihop överlappande möten så dubbelbokningar inte dubbelräknas.
 */
export declare function computeCalendarFocusMetrics(cache: any, viewerPrincipalId: any, { from, to, workdayHours, isSharedOfficeCalendar, sharedAllowedPrincipalIds, now }?: {
    from?: undefined;
    isSharedOfficeCalendar?: boolean | undefined;
    now?: number | undefined;
    sharedAllowedPrincipalIds?: never[] | undefined;
    to?: undefined;
    workdayHours?: number | undefined;
}): {
    blocked: boolean;
    meetingMinutes: number;
    focusMinutes: number;
    meetingCount: number;
    meetingSharePct: number;
    capacityMinutes?: undefined;
} | {
    blocked: boolean;
    meetingCount: number;
    meetingMinutes: number;
    focusMinutes: number;
    capacityMinutes: number;
    meetingSharePct: number;
};
/**
 * Beräknar action-velocity, flaskhalsar och skopad arbetsbelastning under strikt nodbehörighet.
 */
export declare function computeWorkflowActionMetrics(actionStore: any, graph: any, viewerPrincipalId: any, { scopeNodeId, directory, labelRegistry, from, to, now }?: {
    directory?: null | undefined;
    from?: null | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
    scopeNodeId?: null | undefined;
    to?: null | undefined;
}): {
    total: number;
    openCount: number;
    actionableCount: number;
    blockedCount: number;
    doneCount: number;
    completionRate: number;
    avgLeadTimeMs: number | null;
    bottlenecks: {};
    groups: any[];
    scopedTotal: number;
    scopedOpenCount: number;
    scopedActionableCount: number;
    scopedBlockedCount: number;
    scopedDoneCount: number;
};
/**
 * Summerar live-sessioner som `viewerPrincipalId` har läsbehörighet till inom valfri `scopeNodeId`.
 */
export declare function computeSessionActivityMetrics(sessions: any, graph: any, viewerPrincipalId: any, { scopeNodeId, directory, labelRegistry }?: {
    directory?: null | undefined;
    labelRegistry?: null | undefined;
    scopeNodeId?: null | undefined;
}): {
    sessionCount: number;
    openCount: number;
    participantTotal: number;
};
/**
 * Aggregerar ekonomi-/KPI-värden från `ark`-facets med `projectArkSheetForPrincipal`,
 * formel-taint-spårning och strikt `declassifiedAggregate`-spärr (0 bytes läcka för obehöriga).
 */
export declare function computeFinanceMetrics(graph: any, viewerPrincipalId: any, { scopeNodeId, directory, labelRegistry, partitionStore, requireDeclassifiedAggregate }?: {
    directory?: null | undefined;
    labelRegistry?: null | undefined;
    partitionStore?: null | undefined;
    requireDeclassifiedAggregate?: boolean | undefined;
    scopeNodeId?: null | undefined;
}): {
    items: {
        nodeId: any;
        sheetId: string;
        key: string;
        label: any;
        value: any;
        redacted: boolean;
        declassified: boolean;
    }[];
    visibleCount: number;
    redactedCount: number;
    visibleNumericSum: number;
};
/**
 * Kör en enhetlig `MetricQuery` över kalender, actions, sessioner och ekonomi för `viewerPrincipalId`.
 */
export declare function evaluateMetricQuery(query: any, { graph, actionStore, sessions, calendarCache, viewerPrincipalId, directory, labelRegistry, partitionStore, isSharedOfficeCalendar, sharedAllowedPrincipalIds, now }?: {
    actionStore?: null | undefined;
    calendarCache?: null | undefined;
    directory?: null | undefined;
    graph?: null | undefined;
    isSharedOfficeCalendar?: boolean | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
    partitionStore?: null | undefined;
    sessions?: null | undefined;
    sharedAllowedPrincipalIds?: never[] | undefined;
    viewerPrincipalId?: string | undefined;
}): {
    id: string;
    range: {
        from: any;
        to: any;
    };
    calendar: {
        blocked: boolean;
        meetingMinutes: number;
        focusMinutes: number;
        meetingCount: number;
        meetingSharePct: number;
        capacityMinutes?: undefined;
    } | {
        blocked: boolean;
        meetingCount: number;
        meetingMinutes: number;
        focusMinutes: number;
        capacityMinutes: number;
        meetingSharePct: number;
    } | null;
    actions: {
        total: number;
        openCount: number;
        actionableCount: number;
        blockedCount: number;
        doneCount: number;
        completionRate: number;
        avgLeadTimeMs: number | null;
        bottlenecks: {};
        groups: any[];
        scopedTotal: number;
        scopedOpenCount: number;
        scopedActionableCount: number;
        scopedBlockedCount: number;
        scopedDoneCount: number;
    } | null;
    sessions: {
        sessionCount: number;
        openCount: number;
        participantTotal: number;
    } | null;
    finance: {
        items: {
            nodeId: any;
            sheetId: string;
            key: string;
            label: any;
            value: any;
            redacted: boolean;
            declassified: boolean;
        }[];
        visibleCount: number;
        redactedCount: number;
        visibleNumericSum: number;
    } | null;
};
/**
 * Bygger ett normaliserat `StatsCard`-objekt som garanterar `value: null` när `redacted` är true.
 */
export declare function buildStatsCard({ id, title, query, value, unit, redacted, trendDelta, breakdown }: {
    breakdown?: null | undefined;
    id: any;
    query: any;
    redacted?: boolean | undefined;
    title: any;
    trendDelta?: null | undefined;
    unit?: string | undefined;
    value?: null | undefined;
}): {
    id: string;
    title: string;
    query: any;
    value: null;
    unit?: string | undefined;
    redacted: boolean;
    trendDelta?: undefined;
    breakdown?: undefined;
};
