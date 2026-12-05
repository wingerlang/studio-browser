export type FacilitateAction = import('../types/core.d.mts').FacilitateAction;
export type FacilitateCondition = import('../types/core.d.mts').FacilitateCondition;
export type FacilitatePhase = import('../types/core.d.mts').FacilitatePhase;
export type FacilitateRule = import('../types/core.d.mts').FacilitateRule;
export type FacilitateState = import('../types/core.d.mts').FacilitateState;
export type FacilitateCapability = import('../types/suite.d.mts').FacilitateCapability;
/** @typedef {import('../types/core.d.mts').FacilitateAction} FacilitateAction */
/** @typedef {import('../types/core.d.mts').FacilitateCondition} FacilitateCondition */
/** @typedef {import('../types/core.d.mts').FacilitatePhase} FacilitatePhase */
/** @typedef {import('../types/core.d.mts').FacilitateRule} FacilitateRule */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */
/** @typedef {import('../types/suite.d.mts').FacilitateCapability} FacilitateCapability */
export declare const FACILITATE_CAPABILITIES: readonly string[];
export declare const DEFAULT_DEDUPE_WINDOW_MS = 5000;
export declare const DEFAULT_MAX_DEPTH = 4;
/** @type {ReadonlyArray<{ id: string, label: string, description: string, phases: FacilitatePhase[], rules: FacilitateRule[] }>} */
export declare const FACILITATE_RECIPES: ReadonlyArray<{
    id: string;
    label: string;
    description: string;
    phases: FacilitatePhase[];
    rules: FacilitateRule[];
}>;
/** Returnerar alla inbyggda svenska faciliteringsrecept. */
export declare function getFacilitateRecipes(): readonly {
    id: string;
    label: string;
    description: string;
    phases: FacilitatePhase[];
    rules: FacilitateRule[];
}[];
/** Hämtar ett inbyggt faciliteringsrecept via id. */
export declare function getFacilitateRecipe(recipeId: any): {
    id: string;
    label: string;
    description: string;
    phases: FacilitatePhase[];
    rules: FacilitateRule[];
} | null;
/**
 * Normaliserar verktygets deklarerade capabilities från lista, Set, manifest eller map.
 * @param {FacilitateCapability[] | Set<string> | Record<string, boolean> | { facilitateCapabilities?: readonly string[] } | null | undefined} capsInput
 * @returns {Set<string> | null}
 */
export declare function normalizeCapabilities(capsInput: FacilitateCapability[] | Set<string> | Record<string, boolean> | {
    facilitateCapabilities?: readonly string[];
} | null | undefined): Set<string> | null;
/** Kontrollerar om en specifik faciliteringsförmåga stöds. */
export declare function hasFacilitateCapability(capsInput: any, capability: any): boolean;
/**
 * Validerar en enskild FacilitateAction mot verktygets manifest-capabilities.
 * @param {FacilitateAction} action
 * @param {Parameters<typeof normalizeCapabilities>[0]} [capsInput]
 */
export declare function validateFacilitateAction(action: FacilitateAction, capsInput?: Parameters<typeof normalizeCapabilities>[0]): {
    allowed: boolean;
    reason: string;
    capability: string;
} | {
    reason?: undefined;
    allowed: boolean;
    capability: string;
};
/**
 * Tolkar en svensk villkorssträng (t.ex. `Timer = 0`, `Marginal < 15%`, `Svarsfrekvens >= 80%`).
 * @param {string} rawText
 * @returns {FacilitateCondition}
 */
export declare function parseFacilitateConditionText(rawText: string): FacilitateCondition;
/**
 * Tolkar svensk åtgärdslista (t.ex. `lås & avslöja`, `slå {{dice}}`, `Blockerad`).
 * @param {string} rawText
 * @returns {FacilitateAction[]}
 */
export declare function parseFacilitateActionsText(rawText: string): FacilitateAction[];
/**
 * Tolkar en hel `när X → gör Y`-regel från text till ett `FacilitateRule`-objekt.
 * @param {string} text
 * @param {{ id?: string, label?: string, dedupeWindowMs?: number, maxDepth?: number }} [opts]
 * @returns {FacilitateRule | null}
 */
export declare function parseFacilitateRuleText(text: string, opts?: {
    id?: string;
    label?: string;
    dedupeWindowMs?: number;
    maxDepth?: number;
}): FacilitateRule | null;
/** Formaterar en FacilitateRule till läsbar svensk `när → gör`-sträng. */
export declare function formatFacilitateRuleText(rule: any): any;
/** Beräknar kvarvarande millisekunder för aktiv timer, eller `null` om ingen timer finns. */
export declare function getRemainingTimerMs(state: any, now?: number): number | null;
/**
 * Utvärderar ett villkor mot kontext och faciliteringstillstånd.
 * @param {FacilitateCondition | string} condition
 * @param {Record<string, unknown>} [context]
 * @param {FacilitateState | null} [state]
 * @param {number} [now]
 */
export declare function evaluateFacilitateCondition(condition: FacilitateCondition | string, context?: Record<string, unknown>, state?: FacilitateState | null, now?: number): boolean;
