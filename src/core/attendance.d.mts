export declare const ATTENDANCE_SOURCES: readonly string[];
/** Bygger snabbsökningsindex från `entraState` eller personlista. */
export declare function buildEntraLookupIndex(entraSourceOrPeople: any): {
    people: any[];
    byExact: Map<any, any>;
    byFold: Map<any, any>;
};
/** Matchar en deltagare mot `entraConnector` och returnerar kanonisk identitet + matchningssätt. */
export declare function resolveAttendanceIdentity(participant: any, entraIndex?: null): {
    canonicalKey: string;
    entraId: any;
    principalId: string;
    displayName: any;
    email: any;
    office: any;
    department: any;
    matchedBy: string;
};
/** Skapar ett in-memory närvarolager med stöd för alla tre källorna. */
export declare function createAttendanceStore(initialEvents?: any[]): {
    events: Map<any, any>;
};
/** (a) Läser in `outlook_rsvp` (`attendees[].responseStatus`) från en normaliserad kalenderhändelse. */
export declare function ingestOutlookRsvpAttendance(store: any, calendarEvent: any, { entraState, entraPeople, includeOrganizer, at }?: {
    at?: number | undefined;
    entraPeople?: null | undefined;
    entraState?: null | undefined;
    includeOrganizer?: boolean | undefined;
}): {
    eventId: string;
    ingestedCount: number;
    event: any;
} | null;
/** (b) Registrerar `qr_checkin` (på plats-incheckning + valfritt betyg 1..5). @param {ReturnType<typeof createAttendanceStore>} store @param {string} eventId @param {string | Record<string, unknown>} participant @param {{ rating?: number | null, method?: string, at?: number | string, by?: string, pulseRoomId?: string, entraPeople?: unknown, [key: string]: unknown }} [opts] */
export declare function recordQrCheckin(store: ReturnType<typeof createAttendanceStore>, eventId: string, participant: string | Record<string, unknown>, { rating, method, at, by, pulseRoomId, ...opts }?: {
    rating?: number | null;
    method?: string;
    at?: number | string;
    by?: string;
    pulseRoomId?: string;
    entraPeople?: unknown;
    [key: string]: unknown;
}): any;
/** (c) Registrerar `manual_confirm` (manuell justering i efterhand: `'present'` eller `'absent'`). @param {ReturnType<typeof createAttendanceStore>} store @param {string} eventId @param {string | Record<string, unknown>} participant @param {{ status?: string, by?: string, note?: string, rating?: number | null, at?: number | string, entraPeople?: unknown, [key: string]: unknown }} [opts] */
export declare function recordManualAttendance(store: ReturnType<typeof createAttendanceStore>, eventId: string, participant: string | Record<string, unknown>, { status, by, note, rating, at, ...opts }?: {
    status?: string;
    by?: string;
    note?: string;
    rating?: number | null;
    at?: number | string;
    entraPeople?: unknown;
    [key: string]: unknown;
}): any;
/** Direkt utmatning från Pulse 1-trycks QR-incheckning + betyg till `core/attendance.mjs`. */
export declare function ingestPulseCheckinsToAttendance(store: any, pulseState: any, opts?: {}): {
    ok: boolean;
    eventId: string;
    ingestedCount: number;
    ratingCount: number;
};
/** Löser upp trippel närvaro för ett event med deduplicering mot `entraConnector` & Zero-Leak ReBAC. */
export declare const resolveEventAttendance: (eventRecord: any, opts?: {}) => {
    accessible: boolean;
    blocked: boolean;
    eventId: null;
    title: null;
    uniqueParticipants: number;
    totalCheckins: number;
    attendedCount: number;
    verifiedCount: number;
    rsvpAcceptedCount: number;
    rsvpTentativeCount: number;
    rsvpDeclinedCount: number;
    qrCheckinCount: number;
    manualPresentCount: number;
    manualAbsentCount: number;
    averageRating: number;
    ratingCount: number;
    attendees: never[];
} | {
    accessible: boolean;
    blocked: boolean;
    eventId: any;
    title: any;
    occurredAt: any;
    boundConceptId: any;
    uniqueParticipants: number;
    totalCheckins: number;
    attendedCount: number;
    verifiedCount: number;
    rsvpAcceptedCount: number;
    rsvpTentativeCount: number;
    rsvpDeclinedCount: number;
    qrCheckinCount: number;
    manualPresentCount: number;
    manualAbsentCount: number;
    averageRating: number;
    ratingCount: number;
    attendees: {
        canonicalKey: any;
        displayName: any;
        email: any;
        office: any;
        department: any;
        attended: boolean;
        verifiedPresent: boolean;
        effectiveStatus: any;
        rating: any;
        provenance: {
            sources: any[];
            primarySource: string;
            matchedBy: any;
            rsvpStatus: any;
            qrMethod: any;
            manualBy: any;
        };
    }[];
};
/** Aggregerar unika deltagare vs totala check-ins/deltaganden över flera händelser under strikt Zero-Leak ReBAC. */
export declare function aggregateAttendanceMetrics(storeOrEvents: any, opts?: {}): {
    eventCount: number;
    uniqueParticipants: number;
    uniqueVerifiedParticipants: number;
    totalCheckins: number;
    totalRsvpAccepted: number;
    totalQrCheckins: number;
    totalManualConfirmed: number;
    averageRating: number;
    ratingCount: number;
    byEvent: ({
        accessible: boolean;
        blocked: boolean;
        eventId: null;
        title: null;
        uniqueParticipants: number;
        totalCheckins: number;
        attendedCount: number;
        verifiedCount: number;
        rsvpAcceptedCount: number;
        rsvpTentativeCount: number;
        rsvpDeclinedCount: number;
        qrCheckinCount: number;
        manualPresentCount: number;
        manualAbsentCount: number;
        averageRating: number;
        ratingCount: number;
        attendees: never[];
    } | {
        accessible: boolean;
        blocked: boolean;
        eventId: any;
        title: any;
        occurredAt: any;
        boundConceptId: any;
        uniqueParticipants: number;
        totalCheckins: number;
        attendedCount: number;
        verifiedCount: number;
        rsvpAcceptedCount: number;
        rsvpTentativeCount: number;
        rsvpDeclinedCount: number;
        qrCheckinCount: number;
        manualPresentCount: number;
        manualAbsentCount: number;
        averageRating: number;
        ratingCount: number;
        attendees: {
            canonicalKey: any;
            displayName: any;
            email: any;
            office: any;
            department: any;
            attended: boolean;
            verifiedPresent: boolean;
            effectiveStatus: any;
            rating: any;
            provenance: {
                sources: any[];
                primarySource: string;
                matchedBy: any;
                rsvpStatus: any;
                qrMethod: any;
                manualBy: any;
            };
        }[];
    })[];
    participants: any[];
};
