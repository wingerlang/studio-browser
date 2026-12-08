/**
 * Reducerar Pulse check-in- och betygsoperationer (`checkin.config`, `checkin.submit`, `checkin.checkout`, `checkin.rate`).
 */
export declare const PULSE_CHECKIN_OPS: {
    'checkin.config'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            checkins: boolean;
        };
    };
    'checkin.submit'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            checkins: boolean;
        };
    };
    'checkin.checkout'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            checkins: boolean;
        };
    };
    'checkin.rate'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            checkins: boolean;
        };
    };
};
/** Maskerar personuppgifter eller andra användares betyg vid `anonymous` / `showVotes === false`. */
export declare function projectPulseCheckinFields(state: any, viewerId?: string, { anonymous, showVotes }?: {
    anonymous?: boolean | undefined;
    showVotes?: boolean | undefined;
}): {
    checkins: {};
    ratings: {
        [x: string]: any;
    };
};
/** Genererar `{{checka-in:...}}` / `{{betyg:...}}`-kompatibla tokens & widget-tillstånd från Pulse. */
export declare function buildPulseCheckinWidgetTokens(state: any): {
    checkinToken: string;
    ratingToken: string;
    parsedCheckin: {
        kind: string;
        id: string;
        title: string;
        tag: string;
        raw: string;
    } | null;
    parsedRating: {
        kind: string;
        id: string;
        min: number;
        max: number;
        label: string;
        tag: string;
        raw: string;
    } | null;
    checkinWidgetState: {
        kind: string;
        id: string;
        title: string;
        checkins: any;
    };
    ratingWidgetState: {
        kind: string;
        id: string;
        label: string;
        min: number;
        max: number;
        ratings: any;
    };
};
/** Beräknar sammanfattning för 1-trycks QR-incheckning + betyg via `computeCheckinDisplay` & `computeRatingDisplay`. */
export declare function computePulseCheckinSummary(state: any, actorId?: string): {
    enabled: boolean;
    title: string;
    eventId: string;
    boundConceptId: string;
    checkinCount: number;
    myCheckedIn: boolean;
    myCheckin: any;
    checkinNames: string[];
    averageRating: number;
    ratingCount: number;
    myRating: number | null;
    min: number;
    max: number;
    checkinToken: string;
    ratingToken: string;
    checkinDisplay: string;
    ratingDisplay: string;
};
/** Matar ut Pulses incheckningar och betyg direkt till `core/attendance.mjs`. */
export declare function emitPulseAttendanceToStore(pulseState: any, { store, ...opts }?: {
    store?: null | undefined;
}): {
    ok: boolean;
    eventId: string;
    ingestedCount: number;
    ratingCount: number;
    store: {
        events: Map<any, any>;
    };
    attendance: {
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
    } | null;
};
