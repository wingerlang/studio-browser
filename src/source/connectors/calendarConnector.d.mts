import { addNode } from '../../core/node.mjs';
/**
 * Skapar en lokal, minnesbaserad kalender-delta-cache ägd av en specifik `ownerPrincipalId`.
 * @param {{ ownerPrincipalId?: string, staleMs?: number }} [opts]
 */
export declare function createCalendarCache({ ownerPrincipalId, staleMs }?: {
    ownerPrincipalId?: string;
    staleMs?: number;
}): {
    ownerPrincipalId: string;
    staleMs: number;
    /** @type {Map<string, any>} */
    eventsById: Map<string, any>;
    /** @type {Map<string, string>} */
    byICalUId: Map<string, string>;
    deltaLink: null;
    lastSyncedAt: null;
    subscriptionId: null;
};
/**
 * Normaliserar ett Microsoft Graph `/me/calendarView/delta`-objekt till kanonisk `CalendarEventProperties`-form.
 * @param {Record<string, any>} raw
 * @param {{ ownerPrincipalId?: string, entraPeople?: Array<Record<string, any>>, now?: number | string }} [opts]
 */
export declare function normalizeGraphCalendarEvent(raw: Record<string, any>, { ownerPrincipalId, entraPeople, now }?: {
    ownerPrincipalId?: string;
    entraPeople?: Array<Record<string, any>>;
    now?: number | string;
}): {
    sensitivity?: undefined;
    externalId: string;
    iCalUId: string | null;
    removed: boolean;
    subject?: undefined;
    startsAt?: undefined;
    endsAt?: undefined;
    location?: undefined;
    organizerPrincipalId?: undefined;
    attendeePrincipalIds?: undefined;
    responseStatus?: undefined;
    isPrivateInCalendar?: undefined;
} | {
    externalId: string;
    iCalUId: string;
    subject: string;
    startsAt: string;
    endsAt: string;
    location: string;
    organizerPrincipalId: any;
    attendeePrincipalIds: any[];
    responseStatus: any;
    isPrivateInCalendar: boolean;
    sensitivity: string;
    removed: boolean;
} | null;
/**
 * Applicerar ett Graph-delta-svar (upserts & tombstones) atomiskt på lokal kalendercache.
 * @param {ReturnType<typeof createCalendarCache>} cache
 * @param {Record<string, any>} deltaPayload
 * @param {{ entraPeople?: Array<Record<string, any>>, now?: number | string }} [opts]
 */
export declare function applyCalendarDelta(cache: ReturnType<typeof createCalendarCache>, deltaPayload: Record<string, any>, { entraPeople, now }?: {
    entraPeople?: Array<Record<string, any>>;
    now?: number | string;
}): {
    upserted: number;
    removed: number;
    deltaLink: null;
    nextLink: string | null;
    totalCached: number;
};
/**
 * Kör inkrementell `/me/calendarView/delta`-synk via injicerad `fetcher` och följer `@odata.nextLink`-sidor.
 * @param {ReturnType<typeof createCalendarCache>} cache
 * @param {{ fetcher?: (url: string, init?: RequestInit) => Promise<any>, accessToken?: string, rangeFrom?: string | number | null, rangeTo?: string | number | null, maxPages?: number, entraPeople?: Array<Record<string, any>>, now?: number | string }} [opts]
 */
export declare function syncOutlookCalendarDelta(cache: ReturnType<typeof createCalendarCache>, { fetcher, accessToken, rangeFrom, rangeTo, maxPages, entraPeople, now }?: {
    fetcher?: (url: string, init?: RequestInit) => Promise<any>;
    accessToken?: string;
    rangeFrom?: string | number | null;
    rangeTo?: string | number | null;
    maxPages?: number;
    entraPeople?: Array<Record<string, any>>;
    now?: number | string;
}): Promise<{
    pages: number;
    upserted: number;
    removed: number;
    deltaLink: null;
    totalCached: number;
    lastSyncedAt: null;
}>;
/**
 * Hanterar Microsoft Graph Webhook handshake (`?validationToken=...`) samt `changeNotifications` (`clientState`).
 * @param {{ query?: Record<string, any>, body?: Record<string, any> | null, expectedClientState?: string }} [opts]
 */
export declare function handleCalendarWebhookNotification({ query, body, expectedClientState }?: {
    query?: Record<string, any>;
    body?: Record<string, any> | null;
    expectedClientState?: string;
}): {
    handshake: boolean;
    status: number;
    text: string;
    valid: boolean;
    matchedNotifications: never[];
    shouldTriggerDeltaSync: boolean;
} | {
    text?: undefined;
    handshake: boolean;
    status: number;
    valid: boolean;
    matchedNotifications: {
        subscriptionId: string;
        changeType: string;
        resource: string;
        tenantId: string;
    }[];
    shouldTriggerDeltaSync: boolean;
};
/**
 * Projicerar cachad kalender på <20 ms för `viewerPrincipalId`.
 * Icke-förhandlingsbar invarians: privat kalender & personlig Outlook-cache är strikt `invisible` (0 bytes) för andra användare och gäster.
 */
export declare function projectCalendarForPrincipal(cache: any, viewerPrincipalId: any, { from, to, isSharedOfficeCalendar, sharedAllowedPrincipalIds, now }?: {
    from?: null | undefined;
    isSharedOfficeCalendar?: boolean | undefined;
    now?: number | undefined;
    sharedAllowedPrincipalIds?: never[] | undefined;
    to?: null | undefined;
}): {
    events: any[];
    visibleCount: number;
    blocked: boolean;
    stale: boolean;
    syncRecommended: boolean;
    lastSyncedAt: any;
};
/**
 * Binder ett Outlook-möte 1:1 till en `concept_instance` via `iCalUId` (idempotent över deltagare).
 * Om mötet är privat (`isPrivateInCalendar: true`) låses noden strikt till `ownerPrincipalId` (`invisible`).
 * @param {Parameters<typeof addNode>[0]} graph
 * @param {ReturnType<typeof createCalendarCache>} cache
 * @param {string} iCalUIdOrEventId
 * @param {{ ownerPrincipalId?: string, parentId?: string | null, security?: unknown, directory?: any, labelRegistry?: any, actorId?: string | null, now?: number | string }} [opts]
 */
export declare function bindCalendarEventToConcept(graph: Parameters<typeof addNode>[0], cache: ReturnType<typeof createCalendarCache>, iCalUIdOrEventId: string, { ownerPrincipalId, parentId, security, directory, labelRegistry, actorId, now }?: {
    ownerPrincipalId?: string;
    parentId?: string | null;
    security?: unknown;
    directory?: any;
    labelRegistry?: any;
    actorId?: string | null;
    now?: number | string;
}): {
    concept: any;
    created: boolean;
    event: any;
};
/**
 * Triggar upplåsning av alla `blockedBy: { kind: 'event', nodeId }` som väntar på att mötet/konceptet slutförs.
 */
export declare function triggerMeetingEndedUnlock(actionStore: any, conceptNodeId: any, { now }?: {
    now?: number | undefined;
}): {
    conceptNodeId: string;
    resolvedCount: number;
    unlockedActions: any[];
    events: {
        type: string;
        actionId: any;
        sourceNodeId: any;
        title: any;
        assignees: any[];
        reason: string;
        triggerId: string | null;
        at: string;
    }[];
};
