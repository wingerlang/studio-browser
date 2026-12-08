/** Skapar en gemensam HTTP-adapter mot Concept-serverns dokument-, åtkomst- och export-endpoints. */
export declare function createDocumentHostAdapter({ server, roomId, tool, getAdminKey, getTicket }?: {
    getAdminKey?: null | undefined;
    getTicket?: null | undefined;
    roomId?: string | undefined;
    server?: string | undefined;
    tool?: string | undefined;
}): {
    toolUrl(id: any, targetTool?: string): string;
    listDocs(): Promise<any>;
    createDoc({ targetTool, title, template, access }?: {
        access?: string | undefined;
        targetTool?: string | undefined;
        template?: string | undefined;
        title?: string | undefined;
    }): Promise<any>;
    duplicateDoc(id?: string, { title }?: {
        title?: string | undefined;
    }): Promise<any>;
    getAccess(id?: string): Promise<any>;
    setAccess(id?: string, patch?: {}): Promise<any>;
    exportUrl(id?: string, fmt?: string): string;
};
/** Formaterar den kompakta texten och stilen för det enda Åtkomst-pillret. */
export declare function describeAccessPill(access: any): {
    mode: string;
    icon: string;
    label: string;
};
/**
 * Skapar en fristående controller för den gemensamma Dokument-baren.
 * Renderar in i valfritt mount-element (som döljs automatiskt av `:host([in-studio])`).
 * @param {{
 *  mountEl?: HTMLElement | null,
 *  hostEl?: HTMLElement | null,
 *  popoverHostEl?: HTMLElement | ShadowRoot | null,
 *  tool?: string,
 *  getRoomId?: () => string,
 *  getServer?: () => string,
 *  getAdminKey?: () => string,
 *  getTicket?: () => string,
 *  getTitle?: () => string,
 *  getAccess?: () => Record<string, unknown> | null,
 *  getSaveState?: () => 'saved' | 'dirty' | 'saving' | 'local',
 *  getShareUrl?: (() => string) | null,
 *  isAdmin?: () => boolean,
 *  canRename?: (() => boolean) | null,
 *  onRename?: ((title: string) => void) | null,
 *  onOpenDoc?: ((arg: string | { id: string, tool?: string, adminKey?: string }, tool?: string) => unknown | Promise<unknown>) | null,
 *  onImport?: (() => void) | null,
 *  onExport?: (() => void) | null,
 *  onHistory?: (() => void) | null,
 *  onAccessChanged?: ((next: unknown) => void) | null,
 *  onToast?: ((msg: string) => void) | null,
 *  canShowInbox?: (() => boolean) | null,
 *  getFacilitateState?: (() => import('../types/core.d.mts').FacilitateState | null | undefined) | null,
 *  onFacilitateChange?: ((next: import('../types/core.d.mts').FacilitateState | null, meta?: { source?: string }) => void) | null,
 *  onFacilitateAction?: ((action: import('../types/core.d.mts').FacilitateAction, result?: Record<string, unknown>) => void) | null,
 *  onFacilitateActions?: ((actions: import('../types/core.d.mts').FacilitateAction[], result: Record<string, unknown>) => void) | null,
 *  getFacilitateContext?: (() => Record<string, unknown>) | null,
 *  facilitateCapabilities?: Parameters<typeof import('./docBarFacilitate.mjs').createDocBarFacilitateBridge>[0]['facilitateCapabilities'],
 *  showFacilitate?: (() => boolean) | boolean | null
 * }} [opts]
 */
export declare function createDocumentBarController({ mountEl, hostEl, popoverHostEl, tool, getRoomId, getServer, getAdminKey, getTicket, getTitle, getAccess, getSaveState, getShareUrl, isAdmin, onRename, onOpenDoc, onImport, onExport, onHistory, onAccessChanged, onToast, canShowInbox, getFacilitateState, onFacilitateChange, onFacilitateAction, onFacilitateActions, getFacilitateContext, facilitateCapabilities, showFacilitate }?: {
    mountEl?: HTMLElement | null;
    hostEl?: HTMLElement | null;
    popoverHostEl?: HTMLElement | ShadowRoot | null;
    tool?: string;
    getRoomId?: () => string;
    getServer?: () => string;
    getAdminKey?: () => string;
    getTicket?: () => string;
    getTitle?: () => string;
    getAccess?: () => Record<string, unknown> | null;
    getSaveState?: () => 'saved' | 'dirty' | 'saving' | 'local';
    getShareUrl?: (() => string) | null;
    isAdmin?: () => boolean;
    canRename?: (() => boolean) | null;
    onRename?: ((title: string) => void) | null;
    onOpenDoc?: ((arg: string | {
        id: string;
        tool?: string;
        adminKey?: string;
    }, tool?: string) => unknown | Promise<unknown>) | null;
    onImport?: (() => void) | null;
    onExport?: (() => void) | null;
    onHistory?: (() => void) | null;
    onAccessChanged?: ((next: unknown) => void) | null;
    onToast?: ((msg: string) => void) | null;
    canShowInbox?: (() => boolean) | null;
    getFacilitateState?: (() => import('../types/core.d.mts').FacilitateState | null | undefined) | null;
    onFacilitateChange?: ((next: import('../types/core.d.mts').FacilitateState | null, meta?: {
        source?: string;
    }) => void) | null;
    onFacilitateAction?: ((action: import('../types/core.d.mts').FacilitateAction, result?: Record<string, unknown>) => void) | null;
    onFacilitateActions?: ((actions: import('../types/core.d.mts').FacilitateAction[], result: Record<string, unknown>) => void) | null;
    getFacilitateContext?: (() => Record<string, unknown>) | null;
    facilitateCapabilities?: Parameters<typeof import('./docBarFacilitate.mjs').createDocBarFacilitateBridge>[0]['facilitateCapabilities'];
    showFacilitate?: (() => boolean) | boolean | null;
}): {
    sync: () => void;
    closeMenu: () => void;
    destroy: () => void;
    openPalette: (opts?: {}) => any;
    openDocumentPicker: (dialogOpts?: {}) => {
        close: () => void;
        isClosed: () => boolean;
        list: import("../types/suite.mjs").MountedConceptDocumentListHandle;
        backdrop: any;
    } | null;
    adapter: {
        toolUrl(id: any, targetTool?: string): string;
        listDocs(): Promise<any>;
        createDoc({ targetTool, title, template, access }?: {
            access?: string | undefined;
            targetTool?: string | undefined;
            template?: string | undefined;
            title?: string | undefined;
        }): Promise<any>;
        duplicateDoc(id?: string, { title }?: {
            title?: string | undefined;
        }): Promise<any>;
        getAccess(id?: string): Promise<any>;
        setAccess(id?: string, patch?: {}): Promise<any>;
        exportUrl(id?: string, fmt?: string): string;
    };
    inbox: {
        open: () => Promise<void>;
        close: () => void;
        toggle: () => Promise<void>;
        refresh: () => Promise<void>;
        isOpen: () => boolean;
        getCoreLanes: () => {
            actionable: never[];
            unlocked: never[];
            waiting: never[];
            done: never[];
        };
        destroy: () => void;
    };
    aiBar: {
        open: () => void;
        close: () => void;
        toggle: () => void;
        destroy: () => void;
        isOpen: () => boolean;
    };
    facilitateBar: {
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
    } | null;
};
