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
export declare function buildTodayCalendarStrip(calendarCache: any, graph: any, viewerPrincipalId: any, { dayIso, now, isSharedOfficeCalendar, sharedAllowedPrincipalIds, directory, labelRegistry }?: {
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
export declare function buildStartViewModel({ query, activeChips, sortBy, preset, customWidgets, nodes, actions, unlockedActionIds, calendarCache, graph, viewerPrincipalId, dayIso, statsCards, sharingOverview, directory, labelRegistry, now }?: {
    actions?: never[] | undefined;
    activeChips?: never[] | undefined;
    calendarCache?: null | undefined;
    customWidgets?: null | undefined;
    dayIso?: null | undefined;
    directory?: null | undefined;
    graph?: null | undefined;
    labelRegistry?: null | undefined;
    nodes?: never[] | undefined;
    now?: number | undefined;
    preset?: string | undefined;
    query?: string | undefined;
    sharingOverview?: null | undefined;
    sortBy?: string | undefined;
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
    };
    render: () => string;
    mount: (el: any) => void;
    subscribe(fn: any): () => boolean;
};
