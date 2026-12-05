import { DEFAULT_DEDUPE_WINDOW_MS, DEFAULT_MAX_DEPTH, FACILITATE_CAPABILITIES, FACILITATE_RECIPES, evaluateFacilitateCondition, formatFacilitateRuleText, getFacilitateRecipe, getFacilitateRecipes, getRemainingTimerMs, hasFacilitateCapability, normalizeCapabilities, parseFacilitateActionsText, parseFacilitateConditionText, parseFacilitateRuleText, validateFacilitateAction } from './facilitateRules.mjs';
export { DEFAULT_DEDUPE_WINDOW_MS, DEFAULT_MAX_DEPTH, FACILITATE_CAPABILITIES, FACILITATE_RECIPES, evaluateFacilitateCondition, formatFacilitateRuleText, getFacilitateRecipe, getFacilitateRecipes, getRemainingTimerMs, hasFacilitateCapability, normalizeCapabilities, parseFacilitateActionsText, parseFacilitateConditionText, parseFacilitateRuleText, validateFacilitateAction };
export type FacilitateAction = import('../types/core.d.mts').FacilitateAction;
export type FacilitateCondition = import('../types/core.d.mts').FacilitateCondition;
export type FacilitateState = import('../types/core.d.mts').FacilitateState;
export type FacilitateVisibility = import('../types/core.d.mts').FacilitateVisibility;
/**
 * Normaliserar ett Faciliteringstillstånd. Returnerar `null` när `raw` saknas (100 % additivt).
 * @param {FacilitateState | null | undefined} raw
 * @returns {FacilitateState | null}
 */
export declare function normalizeFacilitateState(raw: FacilitateState | null | undefined): FacilitateState | null;
/** Hämtar aktiv fas från ett `FacilitateState`. */
export declare function getFacilitatePhase(state: any): import("../types/core.d.mts").FacilitatePhase | null;
/**
 * Returnerar effektiva visningsregler (`locked`, `showVotes`, `showAuthors`, `showHidden`, `anonymous`).
 * @param {FacilitateState | null | undefined} state
 * @returns {Required<FacilitateVisibility>}
 */
export declare function getFacilitateVisibility(state: FacilitateState | null | undefined): Required<FacilitateVisibility>;
/** Returnerar `true` endast om dokumentet har aktiv facilitering som låst redigering. */
export declare function isFacilitateEditingLocked(docOrState: any): boolean;
/** Startar eller startar om nedräkningstimern på ett `FacilitateState`. */
export declare function startFacilitateTimer(state: any, durationMs: any, { now, label }?: {
    label?: string | undefined;
    now?: number | undefined;
}): {
    recipeId?: string | null;
    locked?: boolean;
    revealHidden?: boolean;
    showVotes?: boolean;
    showAuthors?: boolean;
    showHidden?: boolean;
    anonymous?: boolean;
    anonymousVotes?: boolean;
    visibility?: import("../types/core.d.mts").FacilitateVisibility;
    activePhaseId?: string | null;
    phaseIndex?: number;
    phases?: import("../types/core.d.mts").FacilitatePhase[];
    rules?: import("../types/core.d.mts").FacilitateRule[];
    firedRuleIds?: Record<string, number>;
    enabled: boolean;
    timer: {
        startedAt: number;
        endsAt: number;
        durationMs: number;
        running: boolean;
        pausedRemainingMs: null;
        label: string;
    };
};
/** Pausar pågående timer och sparar återstående tid. */
export declare function pauseFacilitateTimer(state: any, { now }?: {
    now?: number | undefined;
}): import("../types/core.d.mts").FacilitateState | null;
/** Återställer timern till aktiv fas eller angiven varaktighet utan att starta den. */
export declare function resetFacilitateTimer(state: any, durationMs?: undefined): {
    enabled?: boolean;
    recipeId?: string | null;
    locked?: boolean;
    revealHidden?: boolean;
    showVotes?: boolean;
    showAuthors?: boolean;
    showHidden?: boolean;
    anonymous?: boolean;
    anonymousVotes?: boolean;
    visibility?: import("../types/core.d.mts").FacilitateVisibility;
    activePhaseId?: string | null;
    phaseIndex?: number;
    phases?: import("../types/core.d.mts").FacilitatePhase[];
    rules?: import("../types/core.d.mts").FacilitateRule[];
    firedRuleIds?: Record<string, number>;
    timer: {
        startedAt: null;
        endsAt: null;
        durationMs: number;
        running: boolean;
        pausedRemainingMs: number;
        label: string;
    };
} | null;
/** Uppdaterar visningsregler på ett `FacilitateState`. */
export declare function setFacilitateVisibility(state: any, patch?: {}): {
    enabled?: boolean;
    recipeId?: string | null;
    activePhaseId?: string | null;
    phaseIndex?: number;
    phases?: import("../types/core.d.mts").FacilitatePhase[];
    rules?: import("../types/core.d.mts").FacilitateRule[];
    timer?: {
        startedAt?: number | null;
        endsAt?: number | null;
        durationMs?: number;
        running?: boolean;
        pausedRemainingMs?: number | null;
        label?: string;
    } | null;
    firedRuleIds?: Record<string, number>;
    locked: boolean;
    revealHidden: boolean;
    showHidden: boolean;
    showVotes: boolean;
    showAuthors: boolean;
    anonymous: boolean;
    anonymousVotes: boolean;
    visibility: {
        locked: boolean;
        showVotes: boolean;
        showAuthors: boolean;
        showHidden: boolean;
        anonymous: boolean;
    };
};
/** Byter aktiv fas (via id eller index) och applicerar fasens visningsregler och eventuella timer. */
export declare function setFacilitatePhase(state: any, phaseIdOrIndex: any, { now, startTimer }?: {
    now?: number | undefined;
    startTimer?: boolean | undefined;
}): import("../types/core.d.mts").FacilitateState | null;
/** Går till nästa (eller föregående) fas i `phases`. */
export declare function advanceFacilitatePhase(state: any, delta?: number, opts?: {}): import("../types/core.d.mts").FacilitateState | null;
/**
 * Skapar ett nytt `FacilitateState` utifrån recept eller anpassade faser/regler.
 * @param {Partial<FacilitateState> & { recipeId?: string, durationMs?: number, autoStart?: boolean, now?: number }} [spec]
 * @returns {FacilitateState}
 */
export declare function createFacilitateState(spec?: Partial<FacilitateState> & {
    recipeId?: string;
    durationMs?: number;
    autoStart?: boolean;
    now?: number;
}): FacilitateState;
/** Applicerar ett namngivet svenskt recept på befintligt eller nytt tillstånd. */
export declare function applyFacilitateRecipe(state: any, recipeId: any, { now, durationMs, autoStart }?: {
    autoStart?: boolean | undefined;
    durationMs?: undefined;
    now?: number | undefined;
}): import("../types/core.d.mts").FacilitateState | null;
/** Applicerar inbyggda state-åtgärder (fasbyte, låsning, avslöja, anonymitet) på `FacilitateState`. */
export declare function applyFacilitateStateActions(state: any, actions?: any[], { now }?: {
    now?: number | undefined;
}): import("../types/core.d.mts").FacilitateState;
/**
 * Kör reaktiva `när → gör`-regler med strikt flank-triggning (`false -> true`),
 * dedupliceringsfönster (`dedupeWindowMs`), `maxDepth` (default 4), cykelskydd och capability-gating.
 * @param {FacilitateState} state
 * @param {Record<string, unknown>} [context]
 * @param {{ now?: number, capabilities?: Parameters<typeof normalizeCapabilities>[0], maxDepth?: number, dedupeWindowMs?: number }} [options]
 */
export declare function evaluateFacilitateTriggers(state: FacilitateState, context?: Record<string, unknown>, options?: {
    now?: number;
    capabilities?: Parameters<typeof normalizeCapabilities>[0];
    maxDepth?: number;
    dedupeWindowMs?: number;
}): {
    state: import("../types/core.d.mts").FacilitateState | null;
    triggeredRules: never[];
    actions: never[];
    skippedActions: never[];
    blockedRules: never[];
    depthReached: number;
} | {
    state: import("../types/core.d.mts").FacilitateState;
    triggeredRules: string[];
    actions: (import("../types/core.d.mts").FacilitateAction & {
        ruleId: string;
    })[];
    skippedActions: {
        ruleId: string;
        action: FacilitateAction;
        reason: string;
        capability: string;
    }[];
    blockedRules: {
        ruleId: string;
        reason: string;
        depth: number;
    }[];
    depthReached: number;
};
/** Bekväm hjälpare för en tick-cykel som uppdaterar regler vid `now` och flaggar om något ändrats. */
export declare function tickFacilitateState(state: any, context?: {}, options?: {}): {
    state: import("../types/core.d.mts").FacilitateState | null;
    triggeredRules: never[];
    actions: never[];
    skippedActions: never[];
    blockedRules: never[];
    depthReached: number;
    changed: boolean;
} | {
    state: import("../types/core.d.mts").FacilitateState;
    triggeredRules: string[];
    actions: (import("../types/core.d.mts").FacilitateAction & {
        ruleId: string;
    })[];
    skippedActions: {
        ruleId: string;
        action: FacilitateAction;
        reason: string;
        capability: string;
    }[];
    blockedRules: {
        ruleId: string;
        reason: string;
        depth: number;
    }[];
    depthReached: number;
    changed: boolean;
};
