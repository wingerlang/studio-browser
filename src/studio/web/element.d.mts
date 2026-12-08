import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
export declare class EmergensStudio extends ConceptToolElement {
    doc: any;
    me: any;
    rt: any;
    modalKind: string | null;
    localTheme: any;
    themePopOpen: boolean;
    pendingTransfer: any;
    bindingTabId: any;
    tabLifecycleMap: {};
    sourceDocs: Map<any, any>;
    _liveQueue: Set<any>;
    _liveRunning: boolean;
    _launching: boolean;
    launcherTool: string;
    launcherTemplate: string;
    launcherDraftTitle: string;
    launcherDraftRoom: string;
    launcherMode: string;
    launcherSearch: string;
    launcherFilterTool: string;
    launcherDocs: any[];
    launcherDocsLoading: boolean;
    reportTab: string;
    draggingTabId: any;
    laserOn: boolean;
    remoteLasers: Map<any, any>;
    _localLaser: any;
    _laserLastSend: number;
    paneElements: Map<any, any>;
    /** @type {'saved' | 'dirty' | 'saving'} */
    saveStatus: 'saved' | 'dirty' | 'saving';
    /** @type {Record<string, unknown> | null} */
    docAccess: Record<string, unknown> | null;
    /** @type {((...args: unknown[]) => unknown) | null} */
    createSubRoom: ((...args: unknown[]) => unknown) | null;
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
    toastMsg: string;
    toastTimer: number | null;
    timerInterval: number | null;
    _onKeyDown: (e: any) => void;
    _onGlobalPointerDown: (e: any) => void;
    _onViewportChange: () => void;
    _initialized: boolean | undefined;
    shell: HTMLDivElement | undefined;
    _demoAutoLaunched: boolean | undefined;
    surfaceHostEl: HTMLDivElement | undefined;
    dockEl: HTMLDivElement | undefined;
    tabbarEl: HTMLDivElement | undefined;
    workspaceEl: HTMLElement | undefined;
    splitZonesEl: any;
    laserLayerEl: HTMLDivElement | undefined;
    modalHostEl: HTMLDivElement | undefined;
    overlayLayerEl: HTMLDivElement | undefined;
    paneRecordMap: Map<any, any> | undefined;
    _lastPaneSig: any;
    _lastModalSig: any;
    _lastSurfaceKey: any;
    _activeDemoId: any;
    constructor();
    static get observedAttributes(): string[];
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    get server(): string;
    get apiBase(): string;
    get roomId(): string;
    connectedCallback(): void;
    disconnectedCallback(): void;
    connect(): void;
    sendOp(op: any): void;
    getActivePaneElement(): any;
    getSaveChipLabel(): string;
    updateSaveChip(): void;
    saveAll(): Promise<void>;
    showToast(msg: any): void;
    updateTimerChip(): void;
    findMountedChildByRoom(roomId: any): any;
    applyOpsToChild(childEl: any, ops: any, opts?: {}): Promise<boolean>;
    loadLauncherDocuments(): Promise<void>;
    createRoomOnHost(tool: any, template: any, title: any): Promise<{
        roomId: any;
        title: any;
        adminKey?: undefined;
    } | {
        roomId: any;
        title: any;
        adminKey: any;
    } | null>;
    collectPaneDocs(): {};
    render(): void;
    renderPanes(paneSig: any, visiblePanes: any, visibleCount: any, isSplit: any, theme: any, surface: any): void;
    renderOverlayLayer(theme: any): void;
    positionThemePopover(): void;
    openActiveSearch(): void;
    openDemoGallery(): {
        backdrop: any;
        close: () => void;
        demos: {
            id: string;
            title: string;
            subtitle: string;
            description: string;
            category: string;
            icon: string;
            primaryTool: import("../../types/core.mjs").ConceptToolKind;
            tools: import("../../types/core.mjs").ConceptToolKind[];
            tags: string[];
            stepCount: number;
        }[];
    } | null;
    openConceptHub(): {
        close: () => void;
        view: {
            controller: {
                getViewModel: () => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                setTab: (tabId: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                setQuery: (q: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                setDsl: (dsl: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                toggleChip: (tok: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                removePlainChip: (tokOrId: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                toggleDslMode: (force: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                toggleAudienceView: (force: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                setSignalScope: (scope: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                setSignalStatus: (status: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                setShowAllCards: (showAll: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                selectSmartView(lensId: any): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                acceptRuleSuggestion(objectId: any, ruleId: any): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                revertRuleApplication(objectId: any, ruleId: any): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                bindLooseToConcept(itemId: any, conceptId: any, bindOpts?: {}): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                promoteConcept(nodeId: any): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                openGoalInArk(goalId: any): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                exportGoalProofReport(goalId: any, mode?: string): {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                update: (patch: any) => {
                    activeTab: string;
                    tabs: any;
                    dsl: string;
                    rawQuery: string;
                    plainTranslation: {
                        raw: string;
                        dsl: string;
                        usedPlainSwedish: boolean;
                        chips: any;
                        freeTerms: any[];
                        pipes: string[];
                        explanation: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    parsedDsl: {
                        chips: any[];
                        freeText: string;
                        pipes: string[];
                        normalizedDsl: string;
                        dsl: string;
                        ast: {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: never[];
                            rule: {
                                kind: string;
                                raw: string;
                                whenRaw: string;
                                thenRaw: string;
                                when: import("../../types/core.mjs").FacilitateCondition & {
                                    filter?: ReturnType<typeof import("../../core/dslGrammar.mjs").parseDslFilter>;
                                    widget?: string;
                                };
                                actions: string[];
                            };
                        } | {
                            layer: number;
                            raw: string;
                            normalized: string;
                            filter: {
                                raw: string;
                                groups: {
                                    mineOnly: null;
                                    unbound: null;
                                    recurring: null;
                                    unread: null;
                                    hasAttachment: null;
                                }[];
                                chips: any[];
                            };
                            pipes: ({
                                kind: string;
                                target: number;
                                unit: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                mode?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: null;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                mode: string;
                                field: string;
                                raw: string;
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                unit?: undefined;
                            } | {
                                kind: string;
                                op: any;
                                field: string;
                                raw: string;
                                dimension?: undefined;
                                by?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                kind: string;
                                dimension: string;
                                raw: string;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                kind: string;
                                by: string;
                                raw: string;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                kind: string;
                                field: any;
                                direction: string;
                                raw: string;
                                limit?: undefined;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                kind: string;
                                limit: number;
                                raw: string;
                                view?: undefined;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                kind: string;
                                view: any;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            } | {
                                op?: undefined;
                                dimension?: undefined;
                                by?: undefined;
                                field?: undefined;
                                direction?: undefined;
                                limit?: undefined;
                                view?: undefined;
                                kind: string;
                                raw: string;
                                target?: undefined;
                                mode?: undefined;
                                unit?: undefined;
                            })[];
                            rule: null;
                        };
                    };
                    chips: any[];
                    completions: any[];
                    advancedDslMode: boolean;
                    audienceView: boolean;
                    audienceCopy: Readonly<{
                        buttonLabel: "Dela skärm tryggt";
                        activeLabel: "Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda";
                        inactiveHint: "Sköldknapp som döljer allt märkt Privat och känsliga celler";
                    }>;
                    showAllCards: boolean;
                    day1Limit: number;
                    startCards: any;
                    visibleCards: any;
                    allCardsCount: any;
                    hiddenCardCount: number;
                    tabCounts: {
                        today: number;
                        concepts: number;
                        signals: number;
                        loose: number;
                    };
                    cadence: {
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
                    goals: {
                        id: any;
                        cardKind: string;
                        title: string;
                        dsl: string;
                        current: number;
                        target: number;
                        pct: number;
                        uniqueParticipants: number;
                        totalParticipants: number;
                        summaryText: string;
                        compactBadge: string;
                        statusLabel: string;
                        canOpenInArk: boolean;
                        canExportProof: boolean;
                        proofExportModes: string[];
                    }[];
                    concepts: any;
                    smartViews: {
                        id: any;
                        name: any;
                        description: any;
                        dsl: any;
                        pinned: boolean;
                    }[];
                    signals: {
                        effectiveScope: any;
                        privateLocked: boolean;
                        statusFilter: string;
                        counts: {
                            office: number;
                            private: number;
                            all: number;
                        };
                        cards: {
                            id: any;
                            sourceObjectId: any;
                            cardKind: string;
                            title: string;
                            subtitle: string;
                            partition: string;
                            partitionLabel: "Delat" | "Kontoret" | "Privat";
                            curationStatus: string;
                            curationStatusLabel: any;
                            occurredAt: string;
                            tags: any[];
                            suggestions: {
                                ruleId: any;
                                ruleName: any;
                                state: any;
                                label: any;
                                canAccept: boolean;
                                canRevert: boolean;
                            }[];
                            appliedByRuleIds: any[];
                        }[];
                    };
                    loose: any[];
                    dslResult: {
                        totalCount: number;
                        count: number;
                        elapsedMs: number;
                    };
                    entityPortals: {
                        entityKey: import("../../types/core.mjs").EntityKey;
                        kind: import("../../types/core.mjs").EntityKind;
                        title: string;
                        subtitle: string;
                        badge?: string | null;
                        confidential?: boolean;
                        icon: string;
                        tone: string;
                    }[];
                    directAnswer: Record<string, unknown> | null;
                    lastProofExport: {} | null;
                    lastArkExport: {} | null;
                };
                subscribe(fn: any): () => boolean;
            };
            setThemeMode(mode: any): void;
            render: () => void;
            destroy(): void;
        };
    } | null;
    launchDemoSandbox(demoId: any): void;
    openActiveFinder(): void;
    toggleLaser(forceState?: null): void;
    paneAtPoint(clientX: any, clientY: any): Element | null;
    pruneRemoteLasers(): void;
    renderLasers(): void;
    openStudioQrModal(): void;
}
