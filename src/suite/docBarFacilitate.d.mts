import { createFacilitateBarController } from './facilitateBar.mjs';
export type FacilitateAction = import('../types/core.d.mts').FacilitateAction;
export type FacilitateState = import('../types/core.d.mts').FacilitateState;
export type FacilitateVisibility = import('../types/core.d.mts').FacilitateVisibility;
/** @typedef {import('../types/core.d.mts').FacilitateAction} FacilitateAction */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */
/** @typedef {import('../types/core.d.mts').FacilitateVisibility} FacilitateVisibility */
/**
 * Skapar en säker facilitateBar-brygga för docBar som överlever upprepade DOM-omrenderingar utan dubblettlyssnare.
 * @param {{
 *  tool?: string,
 *  getFacilitateState?: (() => FacilitateState | null | undefined) | null,
 *  onFacilitateChange?: ((next: FacilitateState | null, meta?: { source?: string }) => void) | null,
 *  onFacilitateAction?: ((action: FacilitateAction, result?: Record<string, unknown>) => void) | null,
 *  onFacilitateActions?: ((actions: FacilitateAction[], result: Record<string, unknown>) => void) | null,
 *  getFacilitateContext?: (() => Record<string, unknown>) | null,
 *  facilitateCapabilities?: Parameters<typeof createFacilitateBarController>[0]['capabilities'],
 *  showFacilitate?: (() => boolean) | boolean | null,
 *  onBeforeOpen?: (() => void) | null
 * }} [options]
 */
export declare function createDocBarFacilitateBridge(options?: {
    tool?: string;
    getFacilitateState?: (() => FacilitateState | null | undefined) | null;
    onFacilitateChange?: ((next: FacilitateState | null, meta?: {
        source?: string;
    }) => void) | null;
    onFacilitateAction?: ((action: FacilitateAction, result?: Record<string, unknown>) => void) | null;
    onFacilitateActions?: ((actions: FacilitateAction[], result: Record<string, unknown>) => void) | null;
    getFacilitateContext?: (() => Record<string, unknown>) | null;
    facilitateCapabilities?: Parameters<typeof createFacilitateBarController>[0]['capabilities'];
    showFacilitate?: (() => boolean) | boolean | null;
    onBeforeOpen?: (() => void) | null;
}): {
    enabled: boolean;
    controller: null;
    mount(): void;
    syncMounted(): void;
    close(): void;
    destroy(): void;
} | {
    enabled: boolean;
    controller: {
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
    /** Monterar eller återmonterar pillret i ett nytt `[data-doc-fac-slot]` efter docBar-omrendering. */
    mount(slotEl: any, popoverHostEl: any): void;
    /** Synkar befintligt monterat piller och kör eventuella regelvillkor vid `docBar.sync()`. */
    syncMounted(): void;
    close(): void;
    destroy(): void;
};
/**
 * Bygger standardiserade `docBar`-hooks för live facilitering i verktygen (`ark`, `whiteboard`, `notes`, `mindmap`, `deck`, `pulse`).
 * @param {{
 *  getDoc: () => Record<string, unknown> | null | undefined,
 *  setDocFacilitate: (next: FacilitateState | null) => void,
 *  canControl?: () => boolean,
 *  getContext?: () => Record<string, unknown>,
 *  onLockEditing?: ((locked: boolean) => void) | null,
 *  onRevealHidden?: ((show: boolean, vis?: Required<FacilitateVisibility>) => void) | null,
 *  onAnonymousVotes?: ((anonymous: boolean) => void) | null,
 *  onSyncTimer?: ((timer: FacilitateState['timer']) => void) | null,
 *  onAdvancePhase?: ((action: FacilitateAction) => void) | null,
 *  onSetCell?: ((action: FacilitateAction) => void) | null,
 *  onRollDice?: ((action: FacilitateAction) => void) | null,
 *  onPingMention?: ((action: FacilitateAction) => void) | null,
 *  onToast?: ((msg: string) => void) | null,
 *  onAfterChange?: ((next: FacilitateState | null, meta?: { source?: string }) => void) | null
 * }} cfg
 */
export declare function createToolFacilitateHooks(cfg: {
    getDoc: () => Record<string, unknown> | null | undefined;
    setDocFacilitate: (next: FacilitateState | null) => void;
    canControl?: () => boolean;
    getContext?: () => Record<string, unknown>;
    onLockEditing?: ((locked: boolean) => void) | null;
    onRevealHidden?: ((show: boolean, vis?: Required<FacilitateVisibility>) => void) | null;
    onAnonymousVotes?: ((anonymous: boolean) => void) | null;
    onSyncTimer?: ((timer: FacilitateState['timer']) => void) | null;
    onAdvancePhase?: ((action: FacilitateAction) => void) | null;
    onSetCell?: ((action: FacilitateAction) => void) | null;
    onRollDice?: ((action: FacilitateAction) => void) | null;
    onPingMention?: ((action: FacilitateAction) => void) | null;
    onToast?: ((msg: string) => void) | null;
    onAfterChange?: ((next: FacilitateState | null, meta?: {
        source?: string;
    }) => void) | null;
}): {
    getFacilitateState: () => import("../types/core.d.mts").FacilitateState | null;
    getFacilitateContext: () => Record<string, unknown>;
    onFacilitateChange: (nextFac: any, meta: any) => void;
    onFacilitateAction: (action: any) => void;
};
