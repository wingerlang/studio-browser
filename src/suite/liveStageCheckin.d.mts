export declare const STAGE_TRANSITION_MODES: readonly string[];
/**
 * Skapar kompakt QR-SVG för expanderbar header-visning utan sidoeffekter.
 * @param {string} url
 * @param {number} [size]
 * @returns {string}
 */
export declare function buildCompactQrSvg(url: string, size?: number): string;
/**
 * Avgör ankare för Live Stage utan att tvinga användaren bort från aktuell vy (t.ex. till första anteckningen).
 * @param {{
 *  activeRoom?: { uuid?: string | null, title?: string | null, tool?: string | null } | null,
 *  viewMode?: string | null,
 *  viewTitle?: string | null,
 *  stageRooms?: ReadonlyArray<{ uuid?: string | null, title?: string | null, tool?: string | null }> | null
 * }} [opts]
 * @returns {{ kind: 'room' | 'view', roomUuid: string | null, title: string, shouldSwitchToRoom: boolean }}
 */
export declare function resolveLiveStageAnchor({ activeRoom, viewMode, viewTitle, stageRooms }?: {
    activeRoom?: {
        uuid?: string | null;
        title?: string | null;
        tool?: string | null;
    } | null;
    viewMode?: string | null;
    viewTitle?: string | null;
    stageRooms?: ReadonlyArray<{
        uuid?: string | null;
        title?: string | null;
        tool?: string | null;
    }> | null;
}): {
    kind: 'room' | 'view';
    roomUuid: string | null;
    title: string;
    shouldSwitchToRoom: boolean;
};
/**
 * Löser vilken övergångseffekt som ska användas, och stänger av 3D-rotationer när
 * `prefers-reduced-motion` (`reducedMotion: true`) är aktivt.
 */
export declare function resolveEffectiveTransition(requested?: string, { reducedMotion }?: {
    reducedMotion?: boolean | undefined;
}): string;
/** Returnerar `true` när sessionen eller fasen befinner sig i QR-incheckningsläge. */
export declare function isCheckinScreenActive(sessionView: any, { screen, phase, pulseState, checkinMode }?: {
    checkinMode?: boolean | undefined;
    phase?: null | undefined;
    pulseState?: null | undefined;
    screen?: string | undefined;
}): boolean;
/**
 * Bygger sammanställd live-inchecknings- och närvarostatus från `pulse/checkin` + `core/attendance`
 * med strikt Zero-Leak (`audienceView: true` på storskärm strippar alltid personuppgifter).
 */
export declare function buildStageAttendanceSummary({ sessionView, pulseState, attendanceStore, eventId, entraPeople, audienceView, actorId, enabled }?: {
    actorId?: string | undefined;
    attendanceStore?: null | undefined;
    audienceView?: boolean | undefined;
    enabled?: boolean | undefined;
    entraPeople?: never[] | undefined;
    eventId?: string | undefined;
    pulseState?: null | undefined;
    sessionView?: null | undefined;
}): {
    enabled: boolean;
    eventId: string;
    title: string;
    checkinCount: number;
    uniqueParticipants: number;
    verifiedCount: number;
    averageRating: number;
    ratingCount: number;
    myCheckedIn: boolean;
    myRating: any;
    min: number;
    max: number;
    liveCounterLabel: string;
};
/** Renderar interaktiv QR-incheckning & 1-trycksbetyg för deltagarmobil (`0` `.innerHTML =`). */
export declare function renderMobileCheckinControlsHtml(checkin: any, { interactive }?: {
    interactive?: boolean | undefined;
}): string;
/** Renderar live-räknare för incheckade och unika deltagare på storskärm (`0` `.innerHTML =`). */
export declare function renderDirectorCheckinBannerHtml(attendance: any): string;
/**
 * Mappar sessionens projicerade läge och aktiva Facilitate-fas/synlighet till deltagarmobilens automatiska mobilmorfning.
 */
export declare function buildMobileMorphModel(sessionView: any, { reducedMotion, facilitate, pulseState, attendanceStore, actorId, entraPeople, checkinMode, now }?: {
    actorId?: string | undefined;
    attendanceStore?: null | undefined;
    checkinMode?: boolean | undefined;
    entraPeople?: never[] | undefined;
    facilitate?: null | undefined;
    now?: number | undefined;
    pulseState?: null | undefined;
    reducedMotion?: boolean | undefined;
}): {
    screen: any;
    status: any;
    nodeId: any;
    nodeTitle: any;
    title: any;
    interactive: boolean;
    canInteract: boolean;
    ctaLabel: any;
    transition: string;
    joinCode: any;
    locked: boolean;
    showVotes: boolean;
    showAuthors: boolean;
    showHidden: boolean;
    anonymous: boolean;
    phaseId: string | null;
    phaseLabel: string | null;
    remainingMs: number | null;
    morphState: string;
    checkin: {
        enabled: boolean;
        eventId: string;
        title: string;
        checkinCount: number;
        uniqueParticipants: number;
        verifiedCount: number;
        averageRating: number;
        ratingCount: number;
        myCheckedIn: boolean;
        myRating: any;
        min: number;
        max: number;
        liveCounterLabel: string;
    };
};
