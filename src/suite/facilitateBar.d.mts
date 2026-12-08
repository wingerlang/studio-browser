import { normalizeCapabilities } from '../core/facilitate.mjs';
export type FacilitateAction = import('../types/core.d.mts').FacilitateAction;
export type FacilitateState = import('../types/core.d.mts').FacilitateState;
/**
 * Bygger kompakt sammanfattningstext för facilitator-pillret utan extra verktygsrad.
 * @param {FacilitateState | null} state
 * @param {number} [now]
 */
export declare function describeFacilitatePill(state: FacilitateState | null, now?: number): {
    active: boolean;
    locked: boolean;
    icon: string;
    label: string;
    title: string;
};
/**
 * Skapar en reaktiv controller för Facilitator-pill + popover (DOM + headless).
 * @param {{
 *  mountEl?: HTMLElement | null, popoverHostEl?: HTMLElement | ShadowRoot | null,
 *  tool?: string, capabilities?: Parameters<typeof normalizeCapabilities>[0],
 *  initialState?: FacilitateState | null, getState?: (() => FacilitateState | null) | null,
 *  getContext?: (() => Record<string, unknown>) | null,
 *  onChange?: ((state: FacilitateState | null, meta?: { source?: string }) => void) | null,
 *  onActions?: ((actions: FacilitateAction[], result: Record<string, unknown>) => void) | null,
 *  onOpen?: (() => void) | null,
 *  now?: () => number
 * }} [options]
 */
export declare function createFacilitateBarController(options?: {
    mountEl?: HTMLElement | null;
    popoverHostEl?: HTMLElement | ShadowRoot | null;
    tool?: string;
    capabilities?: Parameters<typeof normalizeCapabilities>[0];
    initialState?: FacilitateState | null;
    getState?: (() => FacilitateState | null) | null;
    getContext?: (() => Record<string, unknown>) | null;
    onChange?: ((state: FacilitateState | null, meta?: {
        source?: string;
    }) => void) | null;
    onActions?: ((actions: FacilitateAction[], result: Record<string, unknown>) => void) | null;
    onOpen?: (() => void) | null;
    now?: () => number;
}): {
    getState: () => import("../types/core.d.mts").FacilitateState | null;
    setState: (next: any, source?: string) => import("../types/core.d.mts").FacilitateState | null;
    getSummary: () => {
        active: boolean;
        locked: boolean;
        icon: string;
        label: string;
        title: string;
    };
    isOpen: () => boolean;
    open: () => boolean;
    close: () => boolean;
    toggle: () => boolean;
    selectRecipe: (recipeId: any, opts?: {}) => import("../types/core.d.mts").FacilitateState | null;
    startCustomTimer: (durationMs?: number) => import("../types/core.d.mts").FacilitateState | null;
    toggleTimer: () => import("../types/core.d.mts").FacilitateState | null;
    resetTimer: (durationMs?: undefined) => import("../types/core.d.mts").FacilitateState | null;
    setPhase: (phaseIdOrIndex: any) => import("../types/core.d.mts").FacilitateState | null;
    nextPhase: () => import("../types/core.d.mts").FacilitateState | null;
    prevPhase: () => import("../types/core.d.mts").FacilitateState | null;
    toggleVisibility: (key: any, forceVal?: undefined) => import("../types/core.d.mts").FacilitateState | null;
    addRule: (ruleOrText: any) => any;
    removeRule: (ruleId: any) => import("../types/core.d.mts").FacilitateState | null;
    toggleRule: (ruleId: any) => import("../types/core.d.mts").FacilitateState | null;
    tick: (extraContext?: {}, nowOverride?: undefined) => {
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
            action: import("../core/facilitate.mjs").FacilitateAction;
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
    } | {
        state: import("../types/core.d.mts").FacilitateState | null;
        changed: boolean;
        triggeredRules: never[];
        actions: never[];
        skippedActions: never[];
        blockedRules: never[];
    };
    sync: () => void;
    mount(nextMountEl: any, nextPopoverHostEl?: undefined): void;
    subscribe: (fn: any) => () => boolean;
    destroy: () => void;
};
