/**
 * Bygger Kalender/Möte-lins (dag eller vecka) mot lokal Outlook-delta-cache (<20 ms)
 * med strikt privatskydd och 1-klicks-koppling till bundet Koncept & Live-session.
 * @param {{
 *  calendarCache?: any,
 *  graph?: any,
 *  viewerPrincipalId?: string,
 *  viewMode?: string,
 *  anchorDate?: string | null,
 *  isSharedOfficeCalendar?: boolean,
 *  sharedAllowedPrincipalIds?: string[],
 *  directory?: any,
 *  labelRegistry?: any,
 *  now?: number
 * }} [opts]
 */
export declare function buildCalendarLensModel({ calendarCache, graph, viewerPrincipalId, viewMode, anchorDate, isSharedOfficeCalendar, sharedAllowedPrincipalIds, directory, labelRegistry, now }?: {
    calendarCache?: any;
    graph?: any;
    viewerPrincipalId?: string;
    viewMode?: string;
    anchorDate?: string | null;
    isSharedOfficeCalendar?: boolean;
    sharedAllowedPrincipalIds?: string[];
    directory?: any;
    labelRegistry?: any;
    now?: number;
}): {
    viewMode: string;
    from: string;
    to: string;
    blocked: boolean;
    days: never[];
    visibleCount: number;
    focusMetrics: {
        blocked: boolean;
        meetingMinutes: number;
        focusMinutes: number;
        meetingCount: number;
        meetingSharePct: number;
    };
    stale?: undefined;
} | {
    viewMode: string;
    from: string;
    to: string;
    blocked: boolean;
    days: {
        dayIso: string;
        events: any[];
    }[];
    visibleCount: number;
    stale: boolean;
    focusMetrics: {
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
};
/**
 * Renderar XSS-säker HTML för Kalender/Möte-linsen.
 */
export declare function renderCalendarLensMarkup(model: any): string;
/**
 * Bygger Ekonomi-lins ovanpå `Ark` och `computeFinanceMetrics` under strikt `declassifiedAggregate`-spärr.
 * @param {{ graph?: any, viewerPrincipalId?: string, scopeNodeId?: string | null, directory?: any, labelRegistry?: any, partitionStore?: any, requireDeclassifiedAggregate?: boolean }} [opts]
 */
export declare function buildEconomyLensModel({ graph, viewerPrincipalId, scopeNodeId, directory, labelRegistry, partitionStore, requireDeclassifiedAggregate }?: {
    graph?: any;
    viewerPrincipalId?: string;
    scopeNodeId?: string | null;
    directory?: any;
    labelRegistry?: any;
    partitionStore?: any;
    requireDeclassifiedAggregate?: boolean;
}): {
    rows: {
        nodeId: any;
        sheetId: string;
        key: string;
        label: any;
        value: any;
        redacted: boolean;
        declassified: boolean;
        statusLabel: string;
        displayValue: string;
    }[];
    visibleCount: number;
    redactedCount: number;
    visibleNumericSum: number;
};
/**
 * Renderar XSS-säker HTML för Ekonomi-linsen.
 */
export declare function renderEconomyLensMarkup(model: any): string;
/**
 * Bygger Statistik-lins (`StatsLens`) med enhetliga `StatsCard`-objekt som kan pinnas & bäddas in.
 * @param {{ query?: any, graph?: any, actionStore?: any, sessions?: any, calendarCache?: any, viewerPrincipalId?: string, directory?: any, labelRegistry?: any, partitionStore?: any, isSharedOfficeCalendar?: boolean, sharedAllowedPrincipalIds?: string[], now?: number }} [opts]
 */
export declare function buildStatsLensModel({ query, graph, actionStore, sessions, calendarCache, viewerPrincipalId, directory, labelRegistry, partitionStore, isSharedOfficeCalendar, sharedAllowedPrincipalIds, now }?: {
    query?: any;
    graph?: any;
    actionStore?: any;
    sessions?: any;
    calendarCache?: any;
    viewerPrincipalId?: string;
    directory?: any;
    labelRegistry?: any;
    partitionStore?: any;
    isSharedOfficeCalendar?: boolean;
    sharedAllowedPrincipalIds?: string[];
    now?: number;
}): {
    queryId: any;
    range: any;
    raw: {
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
    cards: {
        id: string;
        title: string;
        query: any;
        value: null;
        unit?: string | undefined;
        redacted: boolean;
        trendDelta?: undefined;
        breakdown?: undefined;
    }[];
};
/**
 * Renderar XSS-säker HTML för Statistik-linsen med Pin & RefNode-knappar.
 */
export declare function renderStatsLensMarkup(model: any): string;
/**
 * Pinnar ett statistik- eller ekonomikort på Startvyn som en `kind: 'atom'`-nod (`pinned: true`).
 */
export declare function pinLensCardToStartView(graph: any, { id, title, cardKind, metricQuery, security, parentId }: {
    cardKind?: string | undefined;
    id?: undefined;
    metricQuery?: null | undefined;
    parentId?: null | undefined;
    security?: undefined;
    title: any;
}, { actorId, now }?: {
    actorId?: string | undefined;
    now?: number | undefined;
}): any;
/**
 * Bäddar in ett pinnat statistik-/ekonomikort som live `RefNode` inne i ett Deck eller Board
 * så att samma granulära ReBAC-behörighet gäller vid presentation och visning.
 */
export declare function embedLensCardAsRefNode(graph: any, { targetFacetId, cardNodeId, title, actorId, now }: {
    actorId?: string | undefined;
    cardNodeId: any;
    now?: number | undefined;
    targetFacetId: any;
    title?: string | undefined;
}): any;
export declare const CALENDAR_DENSITY_MODES: readonly string[];
export declare const CALENDAR_DENSITY_STORAGE_KEY = "c3.concept.calendarDensity";
/**
 * Normaliserar kalenderns densitetsläge (`'airy'` eller `'compact'`, default `'airy'`).
 * @param {unknown} raw
 * @returns {'airy' | 'compact'}
 */
export declare function normalizeCalendarDensity(raw: unknown): 'airy' | 'compact';
/**
 * Returnerar layout- och täthetstokens för Kalender & Möteslins på widescreen-skärmar (T-1936).
 * @param {unknown} density
 * @returns {{
 *  mode: 'airy' | 'compact',
 *  maxWidthPx: number,
 *  cellMinHeightPx: number,
 *  weekDayMinHeightPx: number,
 *  gridGapClass: string,
 *  cardPaddingClass: string,
 *  maxVisibleEventsPerDay: number,
 *  showDescriptions: boolean
 * }}
 */
export declare function computeCalendarDensityTokens(density?: unknown): {
    mode: 'airy' | 'compact';
    maxWidthPx: number;
    cellMinHeightPx: number;
    weekDayMinHeightPx: number;
    gridGapClass: string;
    cardPaddingClass: string;
    maxVisibleEventsPerDay: number;
    showDescriptions: boolean;
};
