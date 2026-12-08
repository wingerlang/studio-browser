/** @param {number | string} [input] */
export declare function toCalIso(input?: number | string): string;
/** @param {unknown} val */
export declare function toCalMs(val: unknown): number;
/** @param {unknown} rawEmail @param {Array<Record<string, any>>} [entraPeople] */
export declare function mapEmailToPrincipal(rawEmail: unknown, entraPeople?: Array<Record<string, any>>): any;
/** Bygger stabil dedupliceringsnyckel `(sourceKind, externalId || iCalUId)`. */
export declare function buildCalendarDedupeKey({ sourceKind, externalId, iCalUId }?: {
    externalId?: string | undefined;
    iCalUId?: string | undefined;
    sourceKind?: string | undefined;
}): string;
/**
 * Normaliserar ett Graph- eller kalenderevent med full attendee-status, `sourceKind` och C3-koppling.
 * @param {Record<string, any>} raw
 * @param {{ ownerPrincipalId?: string, entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptId?: string | null, now?: number | string }} [opts]
 */
export declare function normalizeCalendarEventRecord(raw: Record<string, any>, { ownerPrincipalId, entraPeople, sourceKind, isOfficeCalendar, boundConceptId, now }?: {
    ownerPrincipalId?: string;
    entraPeople?: Array<Record<string, any>>;
    sourceKind?: string;
    isOfficeCalendar?: boolean;
    boundConceptId?: string | null;
    now?: number | string;
}): {
    externalId: string;
    iCalUId: string | null;
    sourceKind: string;
    dedupeKey: string;
    removed: boolean;
    subject?: undefined;
    startsAt?: undefined;
    endsAt?: undefined;
    location?: undefined;
    organizerPrincipalId?: undefined;
    organizerEmail?: undefined;
    organizerName?: undefined;
    attendeePrincipalIds?: undefined;
    attendees?: undefined;
    responseStatus?: undefined;
    isPrivateInCalendar?: undefined;
    sensitivity?: undefined;
    visibilityPartition?: undefined;
    isOfficeCalendar?: undefined;
    boundConceptId?: undefined;
    categories?: undefined;
    recurring?: undefined;
    seriesMasterId?: undefined;
} | {
    externalId: string;
    iCalUId: string;
    sourceKind: string;
    dedupeKey: string;
    subject: string;
    startsAt: string;
    endsAt: string;
    location: string;
    organizerPrincipalId: any;
    organizerEmail: string;
    organizerName: string;
    attendeePrincipalIds: any[];
    attendees: {
        principalId: any;
        email: string;
        name: string;
        responseStatus: any;
        type: string;
    }[];
    responseStatus: any;
    isPrivateInCalendar: boolean;
    sensitivity: string;
    visibilityPartition: string;
    isOfficeCalendar: boolean;
    boundConceptId: string | null;
    categories: string[];
    recurring: boolean;
    seriesMasterId: string | null;
    removed: boolean;
} | null;
/**
 * Löser historiska/framtida datumintervall (`2026`, `i-år`, `kvartal`, `Q1`–`Q4`, `2026-Q2`, `YYYY-MM..YYYY-MM`) i `Europe/Stockholm`.
 * @param {string | { from?: string | number | null, to?: string | number | null, fromMs?: number, toMs?: number } | null} [rangeInput]
 * @param {number | string} [now]
 */
export declare function resolveCalendarRange(rangeInput?: string | {
    from?: string | number | null;
    to?: string | number | null;
    fromMs?: number;
    toMs?: number;
} | null, now?: number | string): {
    fromMs: number;
    toMs: number;
    fromIso: string;
    toIso: string;
    label: any;
    key: string;
};
/**
 * C3-inklusionsregel: kontorskalender eller koncepthänknutna event (`boundConceptId`) tas med oavsett `< 4 attendees`-heuristik.
 * @param {Record<string, any>} ev
 * @param {{ isOfficeCalendar?: boolean, boundConceptIds?: Set<string> | Record<string, string> | null, minAttendees?: number, includeSmallPersonal?: boolean }} [opts]
 */
export declare function shouldIncludeCalendarEvent(ev: Record<string, any>, { isOfficeCalendar, boundConceptIds, minAttendees, includeSmallPersonal }?: {
    isOfficeCalendar?: boolean;
    boundConceptIds?: Set<string> | Record<string, string> | null;
    minAttendees?: number;
    includeSmallPersonal?: boolean;
}): boolean;
/**
 * Applicerar historiska/delta-kalenderevents med deduplicering per `(sourceKind, externalId || iCalUId)` & tombstone-rensning.
 * @param {any} cache
 * @param {Record<string, any> | Array<Record<string, any>>} payload
 * @param {{ entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptByICalUId?: Map<string, string> | Record<string, string> | null, now?: number | string }} [opts]
 */
export declare function applyCalendarHistoryBatch(cache: any, payload: Record<string, any> | Array<Record<string, any>>, { entraPeople, sourceKind, isOfficeCalendar, boundConceptByICalUId, now }?: {
    entraPeople?: Array<Record<string, any>>;
    sourceKind?: string;
    isOfficeCalendar?: boolean;
    boundConceptByICalUId?: Map<string, string> | Record<string, string> | null;
    now?: number | string;
}): {
    upserted: number;
    deduplicated: number;
    removed: number;
    deltaLink: any;
    nextLink: string | null;
    totalCached: any;
};
/**
 * Synkar historiskt/framtida kalenderintervall (`2026`, `i-år`, `kvartal`, `Q1`–`Q4`) med `@odata.nextLink`-paginering.
 * @param {any} cache
 * @param {{ fetcher?: (url: string, init?: RequestInit) => Promise<any>, accessToken?: string, range?: string | { from?: string | number | null, to?: string | number | null }, calendarPath?: string, maxPages?: number, entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptByICalUId?: Map<string, string> | Record<string, string> | null, useDeltaLink?: boolean, now?: number | string }} [opts]
 */
export declare function syncHistoricalCalendarRange(cache: any, { fetcher, accessToken, range, calendarPath, maxPages, entraPeople, sourceKind, isOfficeCalendar, boundConceptByICalUId, useDeltaLink, now }?: {
    fetcher?: (url: string, init?: RequestInit) => Promise<any>;
    accessToken?: string;
    range?: string | {
        from?: string | number | null;
        to?: string | number | null;
    };
    calendarPath?: string;
    maxPages?: number;
    entraPeople?: Array<Record<string, any>>;
    sourceKind?: string;
    isOfficeCalendar?: boolean;
    boundConceptByICalUId?: Map<string, string> | Record<string, string> | null;
    useDeltaLink?: boolean;
    now?: number | string;
}): Promise<{
    pages: number;
    upserted: number;
    deduplicated: number;
    removed: number;
    range: {
        fromMs: number;
        toMs: number;
        fromIso: string;
        toIso: string;
        label: any;
        key: string;
    };
    deltaLink: any;
    totalCached: any;
    lastSyncedAt: any;
}>;
/**
 * Frågar historisk/framtida kalender under strikt Zero-Leak ReBAC och C3-heuristik (`< 4 attendees`).
 * @param {any} cache
 * @param {string} viewerPrincipalId
 * @param {{ range?: string | { from?: string | number | null, to?: string | number | null } | null, from?: string | number | null, to?: string | number | null, isSharedOfficeCalendar?: boolean, sharedAllowedPrincipalIds?: string[], boundConceptIds?: Set<string> | Record<string, string> | null, applyC3Heuristic?: boolean, minAttendees?: number, includeSmallPersonal?: boolean, audienceView?: boolean, now?: number | string }} [opts]
 */
export declare function queryCalendarHistory(cache: any, viewerPrincipalId: string, { range, from, to, isSharedOfficeCalendar, sharedAllowedPrincipalIds, boundConceptIds, applyC3Heuristic, minAttendees, includeSmallPersonal, audienceView, now }?: {
    range?: string | {
        from?: string | number | null;
        to?: string | number | null;
    } | null;
    from?: string | number | null;
    to?: string | number | null;
    isSharedOfficeCalendar?: boolean;
    sharedAllowedPrincipalIds?: string[];
    boundConceptIds?: Set<string> | Record<string, string> | null;
    applyC3Heuristic?: boolean;
    minAttendees?: number;
    includeSmallPersonal?: boolean;
    audienceView?: boolean;
    now?: number | string;
}): {
    events: any[];
    visibleCount: number;
    filteredOutSmallCount: number;
    blocked: boolean;
    range: {
        fromMs: number;
        toMs: number;
        fromIso: string;
        toIso: string;
        label: any;
        key: string;
    } | null;
    lastSyncedAt: any;
};
