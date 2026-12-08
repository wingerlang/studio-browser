import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
export declare class EmergensMindmap extends ConceptToolElement {
    doc: any;
    me: {
        id: string;
        name: string;
        role: string;
    } | {
        id: string;
        name: string;
        role: string;
    } | null;
    selected: string;
    selectedIds: Set<any>;
    hoveredId: any;
    editingId: any;
    inspectId: any;
    localDetailMode: any;
    recolorBranch: boolean;
    rt: any;
    view: {
        x: number;
        y: number;
        scale: number;
    };
    centeredOnce: boolean;
    modalKind: string | null;
    localTheme: any;
    themePopOpen: boolean;
    palettePopOpen: boolean;
    reportTab: string;
    timerInterval: number | null;
    _searchCtrl: {
        el: HTMLDivElement;
        getState: () => {
            open: boolean;
            query: string;
            type: string;
            person: string;
            mode: string;
            matched: number;
            total: number;
            activeIndex: number;
            active: boolean;
        };
        isOpen: () => boolean;
        isActive: () => boolean;
        refreshPeople(list: any): void;
        open(): void;
        close(): void;
        setStats(matched: any, total: any, activeIndex?: number): void;
    } | null;
    _searchCursor: number;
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
    /** @type {'saved' | 'dirty' | 'saving'} */
    saveState: 'saved' | 'dirty' | 'saving';
    /** @type {Record<string, unknown> | null} */
    docAccess: Record<string, unknown> | null;
    /** @type {((state: unknown) => void) | null} */
    onConvertToBoard: ((state: unknown) => void) | null;
    _clickEditTimer: any;
    _dblResetTimer: any;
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
    docBarEl: HTMLElement | null;
    _lastSurfaceTheme: any;
    _lastTidySig: string;
    _lastTidyMode: any;
    _layoutAnimTimer: any;
    _graphCatalog: {
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        messages: any;
        links: any[];
        media: any;
        samples: any;
    } | null;
    _catalogLoading: boolean;
    graphResolved: Map<any, any>;
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null;
    _toastTimer: number | null;
    _lastCopyRecord: any;
    _onFocusIn: () => void;
    _onPointerDownMark: () => void;
    _onKeyDown: (e: any) => undefined;
    _onGlobalPointerDown: (e: any) => void;
    wrapEl: HTMLElement | null | undefined;
    wmEl: HTMLElement | null | undefined;
    barEl: Element | null | undefined;
    canvasEl: Element | null | undefined;
    lassoEl: Element | null | undefined;
    bulkEl: Element | null | undefined;
    zoomBarEl: Element | null | undefined;
    footEl: Element | null | undefined;
    palettePopEl: Element | null | undefined;
    modalHostEl: Element | null | undefined;
    _lastLayout: {
        positions: {};
        edges: any[];
        width: number;
        height: number;
    } | undefined;
    constructor();
    static get observedAttributes(): string[];
    attributeChangedCallback(name: any, _oldVal: any, newVal: any): void;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    get server(): string;
    get roomId(): string;
    get mode(): string;
    get isAdmin(): boolean;
    get canEdit(): boolean;
    get perms(): {
        editMode: string;
        allowVotes: boolean;
    };
    connectedCallback(): void;
    disconnectedCallback(): void;
    openSearch(): void;
    openFinder(): void;
    showToast(msg: any): void;
    copySelectedNodes(e?: null, opts?: {}): boolean;
    openClipboardHistory(): void;
    openShortcutsModal(): {
        close: () => void;
        backdrop: any;
        tool: any;
        sections: {
            id: string;
            title: string;
            items: {
                keys: string;
                label: string;
            }[];
        }[];
    } | null;
    handleCommandCollect(e: any): void;
    graphHeaders(): {
        'content-type': string;
    };
    csrfHeaders(): Record<string, string>;
    ensureGraphCatalog(force?: boolean): {
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        messages: any;
        links: any[];
        media: any;
        samples: any;
    } | null;
    getWidgetStateValue(id: any): any;
    getRoomTimerValue(id: any): any;
    getRoomContextValue(): {
        actorId?: string;
        trackDocCycle?: boolean;
        graph?: unknown;
        directory?: unknown;
        labelRegistry?: unknown;
        now?: string | number;
        scopeId?: string;
        workspace?: unknown;
        attendanceStore?: unknown;
        entraPeople?: unknown;
        onlineCount?: number;
        doc: (Record<string, unknown> & {
            id?: string;
            liveWidgets?: Record<string, unknown>;
            audienceView?: boolean;
        }) | null;
        viewerPrincipalId: string;
        audienceView: boolean;
        embedDepth: number;
        maxEmbedDepth: number;
        visitedIds: Set<string>;
        resolveGoal: (dsl: any, parsed?: null) => Record<string, unknown>;
        resolveView: (dsl: any, nextCtx?: {}) => Record<string, unknown>;
    };
    updateOnlineChips(): void;
    handleWidgetAction(act: any): any;
    renderMindmapNodeText(text: any): string;
    getSearchPeople(): {
        id: any;
        name: any;
    }[];
    applySearchState(): void;
    focusSearchMatch(idx: any): void;
    bulkDeleteSelected(): void;
    renderBulkBar(): void;
    setState(doc: any, me?: {
        id: string;
        name: string;
        role: string;
    }): void;
    connect(): Promise<void>;
    updateSaveUi(): void;
    saveNow(): Promise<boolean>;
    buildUndoEntry(operation: any): {
        undo: () => any;
        redo: () => any;
    } | null;
    undo(): Promise<boolean>;
    redo(): Promise<boolean>;
    op(operation: any, { skipHistory }?: {
        skipHistory?: boolean | undefined;
    }): Promise<any>;
    sendToTarget(targetTool: any, mode?: string, nodeId?: null): void;
    openMindmapQrModal(): void;
    openNodeContextMenu(x: any, y: any, nodeId?: null): void;
    addNode(anchorId: any, opts: any): void;
    addNodeAtClientPoint(clientX: any, clientY: any): void;
    startEdit(id: any, initialChar?: null): void;
    navigateByArrow(key: any): void;
    openLiveArkProjection(): Promise<any>;
    exportToBoard(): void;
    generateContextMap(dsl?: string, opts?: {}): Promise<{
        ok: boolean;
        dsl: string;
        title: string;
        mindmapDoc: {
            kind: string;
            id: string;
            title: string;
            createdAt: number;
            seq: number;
            closedAt: null;
            theme: string;
            layoutMode: string;
            detailMode: string;
            permissions: {
                editMode: string;
                allowVotes: boolean;
            };
            timer: null;
            watermark: null;
            liveWidgets: {};
            rootId: string;
            people: {};
            nodes: {
                root: {
                    id: string;
                    parentId: null;
                    text: string;
                    description: string;
                    hiddenNotes: string;
                    tags: never[];
                    color: string;
                    collapsed: boolean;
                    votes: never[];
                    order: number;
                    dx: number;
                    dy: number;
                    authorId: string;
                    authorName: string;
                    createdAt: number;
                };
            };
        };
        ops: Record<string, any>[];
        summary: {
            dsl: string;
            totalItems: number;
            concepts: number;
            decisions: number;
            goals: number;
            participants: number;
            events: number;
            goalEval: {
                current: number;
                target: number;
                uniqueParticipants: number;
                summaryText: string;
            } | null;
            audienceView: boolean;
            generatedAt: number;
        };
    } | null>;
    convertToBoard(): undefined;
    fitStage(layout: any, animate?: boolean): void;
    centerStage(layout: any): void;
    centerOnNode(id: any): void;
    applyStageTransform(animate?: boolean): void;
    updateTimerChip(): void;
    renderModal(): void;
    render(): void;
    renderPalettePopover(themePalette: any, curNode: any, themeDef: any): void;
}
