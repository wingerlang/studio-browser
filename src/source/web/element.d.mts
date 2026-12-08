import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
export declare class EmergensSource extends ConceptToolElement {
    doc: any;
    me: {
        id: string;
        name: string;
        role: string;
    } | null;
    rt: any;
    /** @type {Record<string, unknown> | null} */
    docAccess: Record<string, unknown> | null;
    docBar: {
        sync: () => void;
        closeMenu: () => void;
        destroy: () => void;
        openPalette: (opts?: {}) => any;
        openDocumentPicker: (dialogOpts?: {}) => {
            close: () => void;
            isClosed: () => boolean;
            list: import("../../types/suite.mjs").MountedConceptDocumentListHandle;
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
            getState: () => import("../../types/core.mjs").FacilitateState | null;
            setState: (next: any, source?: string) => import("../../types/core.mjs").FacilitateState | null;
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
            selectRecipe: (recipeId: any, opts?: {}) => import("../../types/core.mjs").FacilitateState | null;
            startCustomTimer: (durationMs?: number) => import("../../types/core.mjs").FacilitateState | null;
            toggleTimer: () => import("../../types/core.mjs").FacilitateState | null;
            resetTimer: (durationMs?: undefined) => import("../../types/core.mjs").FacilitateState | null;
            setPhase: (phaseIdOrIndex: any) => import("../../types/core.mjs").FacilitateState | null;
            nextPhase: () => import("../../types/core.mjs").FacilitateState | null;
            prevPhase: () => import("../../types/core.mjs").FacilitateState | null;
            toggleVisibility: (key: any, forceVal?: undefined) => import("../../types/core.mjs").FacilitateState | null;
            addRule: (ruleOrText: any) => any;
            removeRule: (ruleId: any) => import("../../types/core.mjs").FacilitateState | null;
            toggleRule: (ruleId: any) => import("../../types/core.mjs").FacilitateState | null;
            tick: (extraContext?: {}, nowOverride?: undefined) => {
                state: import("../../types/core.mjs").FacilitateState | null;
                triggeredRules: never[];
                actions: never[];
                skippedActions: never[];
                blockedRules: never[];
                depthReached: number;
                changed: boolean;
            } | {
                state: import("../../types/core.mjs").FacilitateState;
                triggeredRules: string[];
                actions: (import("../../types/core.mjs").FacilitateAction & {
                    ruleId: string;
                })[];
                skippedActions: {
                    ruleId: string;
                    action: import("../../core/facilitate.mjs").FacilitateAction;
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
                state: import("../../types/core.mjs").FacilitateState | null;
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
    } | null;
    docBarEl: HTMLDivElement | null;
    activeViewId: string;
    curationScope: string;
    activeCategory: string;
    activeKindFilter: string;
    layoutOverride: any;
    searchQuery: string;
    addMenuOpen: boolean;
    rulesOpen: boolean;
    inspectedId: any;
    bindingObjectId: any;
    pendingAttachObjectId: any;
    modalKind: string | null;
    draftKind: string;
    exportTab: string;
    selectedIds: Set<any>;
    lastClickedId: any;
    statusBanner: string;
    catalog: any[];
    catalogLoading: boolean;
    catalogOnlyStarred: boolean;
    catalogSearch: string;
    localStars: Set<any>;
    history: {
        push(entry: any): void;
        canUndo: () => boolean;
        canRedo: () => boolean;
        list(): {
            past: {
                index: number;
                label: any;
                at: any;
            }[];
            future: {
                index: number;
                label: any;
                at: any;
            }[];
        };
        undo(): Promise<boolean>;
        redo(): Promise<boolean>;
        clear(): void;
    };
    _connectRescueTimer: any;
    _unbindRemoteUndo: any;
    _onKeyDown: (e: any) => void;
    _onDocClick: () => void;
    localTheme: any;
    shell: HTMLDivElement | undefined;
    constructor();
    static get observedAttributes(): string[];
    get server(): string;
    get apiBase(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    get canMutate(): boolean;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    isStandaloneApp(): boolean;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    isSourceStarred(src: any): boolean;
    emitSourceUpdated(): void;
    openSourceRoom(sourceId: any): void;
    openSourceHub(): void;
    initLocalDoc(targetRoomId?: string): void;
    connect(): void;
    op(payload: any): Promise<any>;
    saveNow(): Promise<void>;
    undo(): Promise<void>;
    redo(): Promise<void>;
    authHeaders(extra?: {}): Record<string, string>;
    uploadSingleMediaFile(file: any): Promise<{
        blobId: any;
        url: any;
        thumbUrl: any;
        mime: any;
        filename: any;
        width: any;
        height: any;
    } | null>;
    sendToTarget(targetTool?: null, items?: any[]): void;
    renderKindFields(kind: any, obj?: null): any;
    renderKindVisual(o: any, mode: any): any;
    renderKpiSummaryBar(items: any): any;
    renderInspector(categories?: any[], allObjects?: any[]): any;
    ensureSurfaceHost(surfaceId?: string): Element;
    renderHub(): void;
    render(): void;
}
