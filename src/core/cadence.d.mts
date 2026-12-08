export type CadenceFrequency = import('../types/core.d.mts').CadenceFrequency;
export type CadenceOccurrence = import('../types/core.d.mts').CadenceOccurrence;
export type CadencePeriod = import('../types/core.d.mts').CadencePeriod;
export type CadenceSpec = import('../types/core.d.mts').CadenceSpec;
export type CadencePartition = import('../types/core.d.mts').MessageVisibilityPartition;
export type CadenceActionStore = ReturnType<typeof import('./actions.mjs').createActionStore>;
/** @typedef {import('../types/core.d.mts').CadenceFrequency} CadenceFrequency */
/** @typedef {import('../types/core.d.mts').CadenceOccurrence} CadenceOccurrence */
/** @typedef {import('../types/core.d.mts').CadencePeriod} CadencePeriod */
/** @typedef {import('../types/core.d.mts').CadenceSpec} CadenceSpec */
/** @typedef {import('../types/core.d.mts').MessageVisibilityPartition} CadencePartition */
/** @typedef {ReturnType<typeof import('./actions.mjs').createActionStore>} CadenceActionStore */
export declare const STOCKHOLM_TZ = "Europe/Stockholm";
export declare const CADENCE_FREQUENCIES: readonly string[];
/** Lägger till `deltaDays` kalenderdagar till ett ISO-datum (`YYYY-MM-DD`). @param {string} isoDate @param {number} deltaDays */
export declare function addIsoDays(isoDate: string, deltaDays: number): string;
/** Returnerar lokala datumkomponenter i `Europe/Stockholm` med måndag = 0 .. söndag = 6. @param {number | string} [now] */
export declare function getStockholmDateParts(now?: number | string): {
    year: any;
    month: any;
    day: any;
    hour: any;
    minute: any;
    second: any;
    weekdayMon0: number;
    isoDate: string;
};
/** Beräknar ISO-8601-vecka (måndag som veckostart) i `Europe/Stockholm`. @param {number | string} [now] */
export declare function getStockholmIsoWeek(now?: number | string): {
    isoYear: number;
    isoWeek: number;
    weekStartDate: string;
    weekEndDate: string;
    todayIso: string;
};
/** Normaliserar frekvenssträng (stöder både engelska och svenska beteckningar). @param {unknown} raw @returns {CadenceFrequency} */
export declare function normalizeCadenceFrequency(raw: unknown): CadenceFrequency;
/** Löser ut aktuell period i `Europe/Stockholm` med måndag-veckostart. @param {CadenceFrequency | string} frequency @param {number | string} [now] @returns {CadencePeriod} */
export declare function resolveCadencePeriod(frequency: CadenceFrequency | string, now?: number | string): CadencePeriod;
/** Normaliserar en `CadenceSpec`. @param {Record<string, unknown>} raw @param {string} [fallbackId] @param {number | string} [now] @returns {CadenceSpec} */
export declare function normalizeCadenceSpec(raw: Record<string, unknown>, fallbackId?: string, now?: number | string): CadenceSpec;
/** Skapar en behållare för `CadenceSpec` och materialiserade periodförekomster. @param {Array<Record<string, unknown>>} [initialSpecs] */
export declare function createCadenceStore(initialSpecs?: Array<Record<string, unknown>>): {
    specs: Map<string, CadenceSpec>;
    instances: Map<string, CadenceOccurrence>;
    seq: number;
};
/** Registrerar eller uppdaterar en `CadenceSpec` utan att duplicera dokumentfiler. @param {ReturnType<typeof createCadenceStore>} store @param {Record<string, unknown>} rawSpec @param {{ now?: number | string }} [opts] @returns {CadenceSpec} */
export declare function registerCadenceSpec(store: ReturnType<typeof createCadenceStore>, rawSpec: Record<string, unknown>, { now }?: {
    now?: number | string;
}): CadenceSpec;
/**
 * Genererar periodförekomster idempotent för aktiva `CadenceSpec` utan att duplicera dokumentfiler.
 * @param {ReturnType<typeof createCadenceStore>} store
 * @param {{ now?: number | string, actionStore?: CadenceActionStore | null, cadenceIds?: string[] | null }} [opts]
 */
export declare function generateCadenceOccurrences(store: ReturnType<typeof createCadenceStore>, { now, actionStore, cadenceIds }?: {
    now?: number | string;
    actionStore?: CadenceActionStore | null;
    cadenceIds?: string[] | null;
}): {
    created: import("../types/core.d.mts").CadenceOccurrence[];
    reused: import("../types/core.d.mts").CadenceOccurrence[];
    totalInstances: number;
    createdDocumentFiles: number;
};
/**
 * Skapar idempotenta för- och eftermötesritualer för ett enskilt möte utan att duplicera mötesdokumentet.
 * @param {ReturnType<typeof createCadenceStore>} store
 * @param {{ id?: string, title: string, meetingDate: string, sourceNodeId?: string | null, conceptNodeId?: string | null, ownerId?: string | null, assignees?: string[], visibilityPartition?: CadencePartition, ownerPrincipalId?: string | null }} meeting
 * @param {{ preMeetingDays?: number, postMeetingDays?: number, preChecklist?: string[], postChecklist?: string[], actionStore?: CadenceActionStore | null, now?: number | string }} [opts]
 */
export declare function createMeetingRituals(store: ReturnType<typeof createCadenceStore>, meeting: {
    id?: string;
    title: string;
    meetingDate: string;
    sourceNodeId?: string | null;
    conceptNodeId?: string | null;
    ownerId?: string | null;
    assignees?: string[];
    visibilityPartition?: CadencePartition;
    ownerPrincipalId?: string | null;
}, { preMeetingDays, postMeetingDays, preChecklist, postChecklist, actionStore, now }?: {
    preMeetingDays?: number;
    postMeetingDays?: number;
    preChecklist?: string[];
    postChecklist?: string[];
    actionStore?: CadenceActionStore | null;
    now?: number | string;
}): {
    pre: import("../types/core.d.mts").CadenceOccurrence;
    post: import("../types/core.d.mts").CadenceOccurrence;
    createdDocumentFiles: number;
};
/** Markerar en kadensförekomst/ritual som avklarad (och synkar länkad ActionItem). @param {ReturnType<typeof createCadenceStore>} store @param {string} occurrenceId @param {{ actorId?: string, actionStore?: CadenceActionStore | null, now?: number | string }} [opts] */
export declare function completeCadenceOccurrence(store: ReturnType<typeof createCadenceStore>, occurrenceId: string, { actorId, actionStore, now }?: {
    actorId?: string;
    actionStore?: CadenceActionStore | null;
    now?: number | string;
}): import("../types/core.d.mts").CadenceOccurrence;
/** Projicerar *Idag & Måsten* i `Europe/Stockholm` (måndag-veckostart) under strikt Zero-Leak ReBAC-filtrering. */
export declare function buildTodayAndMusts({ cadenceStore, actionStore, graph, principalId, directory, labelRegistry, audienceView, now }?: {
    actionStore?: null | undefined;
    audienceView?: boolean | undefined;
    cadenceStore?: null | undefined;
    directory?: null | undefined;
    graph?: null | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
    principalId?: string | undefined;
}): {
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
/** Beräknar avklaringsgrad över synliga kadensförekomster (Zero-Leak: dolda räknas aldrig). */
export declare function getCadenceCompletionStats(store: any, { periodKey, principalId, graph, directory, labelRegistry, audienceView }?: {
    audienceView?: boolean | undefined;
    directory?: null | undefined;
    graph?: null | undefined;
    labelRegistry?: null | undefined;
    periodKey?: null | undefined;
    principalId?: string | undefined;
}): {
    periodKey: null;
    total: number;
    done: number;
    open: number;
    completionRate: number;
};
