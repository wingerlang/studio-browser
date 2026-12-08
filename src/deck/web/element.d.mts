import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
import { collectEmbedRoomCandidates, computeNudgeMoveBlocksOp, EDITABLE_CE_SEL, resolveDeckEscapeAction } from './deckConstants.mjs';
export { EDITABLE_CE_SEL, collectEmbedRoomCandidates, computeNudgeMoveBlocksOp, resolveDeckEscapeAction };
export declare class EmergensDeck extends ConceptToolElement {
    doc: any;
    me: {
        id: string;
        name: string;
        role: string;
        color: string;
    } | null;
    rt: any;
    localSlideId: any;
    presenting: boolean;
    modalKind: string | null;
    masterTab: string;
    masterFocusSlot: string;
    insertTool: any;
    pendingFocusFreeBlockId: any;
    pendingFocusSelector: any;
    _pendingFocusStageMain: boolean;
    activeFreeBlockId: any;
    selectedBlockIds: Set<any>;
    _lastRenderedSlideId: any;
    _lastFocusedWasEditable: boolean;
    _embedPickerSlideId: any;
    embedPickerQuery: string;
    embedPickerTool: string;
    embedPickerError: string;
    embedPickerInput: string;
    embedPickerCreating: boolean;
    reportTab: string;
    slashQuery: string;
    slashCategory: string;
    showSidebar: boolean;
    pptxDraft: any;
    _chartAnimSeq: number;
    upcomingSyncing: boolean;
    upcomingStatus: any;
    lastRxIds: Set<any>;
    lastAnimatedSlideId: any;
    _lastRenderedDocSig: string;
    _lastAnimatedChartKey: string;
    _slideAnimUntil: number;
    _deferredBgRenderTimer: any;
    flippedSlideId: any;
    _flipAnimSlideId: any;
    showNotesPanel: boolean;
    presentShowNotes: boolean;
    _rotTimer: any;
    _rotQuoteIdxBySlide: Map<any, any>;
    _rotPausedSlides: Set<any>;
    _prevRevealSlideId: any;
    _prevRevealStep: number;
    dragBlock: any;
    dragThumbId: any;
    resizeMode: string;
    showEffectsBar: boolean;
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
    _detachBatchUndo: any;
    /** @type {'saved' | 'dirty' | 'saving' | 'local'} */
    saveState: 'saved' | 'dirty' | 'saving' | 'local';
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
    timerInterval: number | null;
    _clockInterval: any;
    _clockStepMs: number;
    _liveTicker: any;
    localTheme: any;
    themePopOpen: boolean;
    connectTimedOut: boolean;
    connectError: string;
    rescueCreating: boolean;
    _connectTimer: any;
    selectedIds: Set<any>;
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
    sourceViewCache: Map<any, any>;
    sourceViewFetching: Set<any>;
    availableSources: any;
    availableSourcesLoading: boolean;
    graphResolved: Map<any, any>;
    _graphPending: Set<any>;
    _graphCatalog: any;
    _unbindChips: (() => void) | null;
    _crdtMap: Map<any, any>;
    _toastTimer: any;
    _lastTidyMode: any;
    _lastTidySelSig: string;
    _layoutAnimTimer: any;
    _arkLiveDocs: Map<any, any>;
    _arkLiveMount: {
        controller: {
            getState: () => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            setMode: (nextMode: any) => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            setSliderValue: (cellKey: any, rawValue: any, sheetId?: null) => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            toggleCell: (cellKey: any, checked: any, sheetId?: null) => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            selectMultiverseWorld: (branch: any) => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            selectScenario: (scenarioId: any) => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            resetSandbox: () => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
            updateSourceDoc: (nextDoc: any, nextActor?: {
                id?: string;
                name?: string;
                role?: string;
                isGuest?: boolean;
                via?: string;
            }) => {
                sliders: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    unit: any;
                    display: string;
                    value: any;
                    min: any;
                    max: any;
                    step: any;
                    delta: any;
                    deltaBadge: any;
                }[];
                toggles: {
                    id: any;
                    sheetId: any;
                    cellKey: string;
                    title: string;
                    checked: boolean;
                }[];
                kpis: {
                    id: any;
                    sheetId: any;
                    cellKey: any;
                    title: any;
                    display: string;
                    numeric: any;
                    delta: any;
                    deltaBadge: any;
                    multiverse: {
                        aDisplay: any;
                        bDisplay: any;
                        deltaDisplay: any;
                        diverges: any;
                    } | null;
                }[];
                ready: boolean;
                title: string;
                mode: string;
                canLiveEdit: boolean;
                guest: boolean;
                activeWorld: string;
                hasMultiverse: boolean;
                multiverseInputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                scenarios: {
                    id: any;
                    name: string;
                    isActive: boolean;
                    isBase: boolean;
                }[];
                activeScenarioId: any;
                dirtyCount: number;
                evalWorkbook?: {
                    sheets: {};
                } | undefined;
                multiverse?: {
                    hasMultiverse: boolean;
                    inputs: never[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: null;
                    worldB: null;
                } | {
                    hasMultiverse: boolean;
                    inputs: {
                        sheetId: string;
                        key: string;
                        fullId: string;
                        spec: import("../../types/ark.mjs").MultiverseSpec;
                    }[];
                    diffKeysBySheet: Record<string, Set<string>>;
                    bySheet: Record<string, Record<string, any>>;
                    byFullId: Map<string, any>;
                    worldA: {
                        sheets: {};
                    };
                    worldB: {
                        sheets: {};
                    };
                } | null | undefined;
            };
        };
        render: () => void;
        updateDoc: (nextDoc: any, nextActor: any) => void;
        destroy: () => void;
    } | null;
    _lastPasteKey: string;
    _pasteRepeatCount: number;
    _lastCopyRecord: any;
    _onFocusIn: () => void;
    _onPointerDownMark: () => void;
    _isDraggingBlock: boolean;
    _activeDragCleanup: any;
    _deferredDocRender: boolean;
    _onKeyDown: (e: any) => void;
    _onPaste: (e: any) => void;
    _initialized: boolean | undefined;
    shell: HTMLDivElement | undefined;
    _detachReviewToolbar: (() => void) | null | undefined;
    _onCommandCollect: ((e: any) => void) | undefined;
    _onCopy: ((e: any) => void) | undefined;
    _detachTextFormat: (() => void) | null | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    _embedCache: any;
    constructor();
    _setNodeHtml(node: any, html: any): void;
    _syncSmartGuides(hostEl: any, guideResult: any, renderOpts?: {}): void;
    graphHeaders(): {
        'content-type': string;
    };
    csrfHeaders(): {
        'X-CSRF-TOKEN': string;
        'X-XSRF-TOKEN': string;
    };
    ensureGraphCatalog(force?: boolean): any;
    uploadWorkspaceImage(file: any): Promise<{
        url: any;
        title: any;
    } | null>;
    insertImageFreeBlock(slide: any, item: any): Promise<void>;
    resolveGraphTokensAsync(tokens?: any[]): Promise<void>;
    fetchLiveSourceView(binding: any, opts?: {}): Promise<void>;
    loadAvailableSources(opts?: {}): Promise<void>;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    static get observedAttributes(): string[];
    get server(): string;
    get apiBase(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    get canEdit(): boolean;
    get canInteractiveEdit(): boolean;
    get master(): {
        header: string;
        headerRight: string;
        footer: string;
        footerCenter: string;
        footerRight: string;
        leftZone: string;
        rightZone: string;
        showDeckTitleInFooter: boolean;
        stamp: {
            text: string;
            style: any;
            position: any;
            offsetX: number;
            offsetY: number;
            rotation: number;
        };
        slideNumber: {
            mode: any;
            position: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        zones: {
            header: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            headerRight: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            footer: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            footerCenter: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            footerRight: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            leftZone: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            rightZone: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            content: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
        };
        font: any;
        stageSize: {
            w: number;
            h: number;
        };
    };
    get canAdd(): boolean;
    get perms(): {
        editMode: any;
        navMode: string;
        allowQa: boolean;
        allowReactions: boolean;
    };
    connectedCallback(): void;
    disconnectedCallback(): void;
    openSearch(): void;
    openFinder(): void;
    openAccessScopeMenu(anchorEl: any): void;
    getDeckStageRect(): {
        width: any;
        height: any;
    };
    copySelectedFreeBlocks(e?: null, opts?: {}): boolean;
    copyLayoutBlock(key: any, blockEl?: null, e?: null, opts?: {}): boolean;
    copyDeckSlides(slides: any, e?: null, opts?: {}): boolean;
    handleCopyEvent(e: any): void;
    pushDeckSnapshotUndo(label: any, beforeSnap: any): void;
    commitDeckBatchOps(ops: any, label?: string): Promise<boolean>;
    pasteClipboardEntryAsFreeBlocks(entry: any): Promise<boolean>;
    pasteDeckSlideEntry(entry: any): Promise<boolean>;
    handlePasteEvent(e: any): void;
    openClipboardHistory(): void;
    handleCommandCollect(e: any): void;
    getSearchPeople(): {
        id: any;
        name: any;
    }[];
    applySearchState(): void;
    focusSearchMatch(idx: any): void;
    applyChipTokenEdit(opts: any): void;
    slideHasPersonChips(slide: any): boolean;
    bulkRewritePersonViews(slides: any, viewMode: any): void;
    get currentSlide(): any;
    get selectedFreeBlockId(): any;
    openConceptRoom(roomUuid: any, tool?: string): void;
    focusStageMain(): void;
    getAiContext(): {
        tool: string;
        docId: any;
        doc: any;
        focusId: any;
        catalog: any;
        canEdit: boolean;
    };
    applyAiBatch(ops: any, opts?: {}): Promise<{
        count?: undefined;
        ok: boolean;
        error: any;
    } | {
        error?: undefined;
        ok: boolean;
        count: number;
    }>;
    openAiAssistant(): void;
    showToast(message: any, durationMs?: number): void;
    promptImportPptx(): void;
    isEditableElement(el: any): boolean;
    blockTokenForElement(el: any): string;
    getSelectedFreeBlockIds(slide?: any): any[];
    getSelectedLayoutBlockKeys(): any[];
    syncBlockSelectionClasses(): void;
    commitEditableAndKeepSelected(el: any): void;
    focusEditableElement(el: any, opts?: {}): void;
    focusFirstSelectedEditable(): boolean;
    duplicateSelectedFreeBlocks(dx?: number, dy?: number): Promise<void>;
    deleteSelectedFreeBlocks(): Promise<void>;
    nudgeSelectedBlocks(key: any, stepPx?: number): Promise<void>;
    layoutBlockFields(key: any): string[];
    blockListHasPersonChips(slide: any, freeBlocks: any, layoutKeys: any): boolean;
    bulkRewriteBlockPersonViews(slide: any, freeBlocks: any, layoutKeys: any, viewMode: any): void;
    sendBlocksTo(targetTool: any, slide: any, freeBlocks: any, layoutKeys: any): void;
    runDeckSpatialLayout(action: any, blocks: any): Promise<boolean>;
    renderBulkBar(): void;
    clearConnectTimer(): void;
    clearLiveClockTimer(): void;
    syncLiveClockTimer(slide: any): void;
    initLocalDoc(): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    connect(): void;
    createNewDeckFromRescue(): Promise<void>;
    emitActivity(): void;
    get officeFallback(): string;
    get deckContext(): {
        organizationName: string;
        officeName: string;
        meetingDate: any;
        meetingTime: string;
        periodStart: any;
        periodEnd: any;
        seriesId: string | null;
        eventId: string | null;
        frozenAt: any;
        frozenValues: {
            nowIso: any;
            organizationName: string;
            officeName: string;
            meetingDate: any;
            meetingTime: string;
            periodStart: any;
            periodEnd: any;
        } | null;
    };
    tok(val: any, slide?: null, idx?: number): string;
    humanize(val: any, slide?: null, idx?: number): string;
    renderChromeTokens(val: any, slide?: null, idx?: number): string;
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
    handleWidgetAction(act: any): void;
    rich(val: any, slide?: null, idx?: number): string;
    resolveUpcomingDisplay(slide: any): any[];
    makeSnapshot(): {
        title: any;
        theme: any;
        master: any;
        context: any;
        slides: any;
        activeSlideId: any;
        dataSources: any;
        accessScope: any;
    };
    op(op: any, { skipHistory }?: {
        skipHistory?: boolean | undefined;
    }): Promise<any>;
    updateSaveUi(): void;
    saveNow(): Promise<boolean>;
    undo(): Promise<boolean>;
    redo(): Promise<boolean>;
    get currentSlideId(): any;
    getRevealTotal(slide: any): any;
    stepReveal(delta: any): boolean;
    stepForward(): void;
    stepSlide(delta: any): void;
    handleKeyDown(e: any): void;
    checkNewReactions(): void;
    updateTimerChip(): void;
    blockAttrs(slide: any, key: any, extraClass?: string): string;
    blockResizeHandleHtml(key: any): string;
    gripHtml(key: any): string;
    objFxBtn(slide: any, key: any): string;
    inlineAttrs(field: any, placeholder?: string, rawValue?: null): string;
    syncUpcomingEvents(slide: any): Promise<void>;
    getShareJoinUrl(): string;
    slideToTransferItem(slide: any): {
        kind: string;
        title: any;
        items: any[];
        color: any;
        sourceTool: string;
        sourceRoomId: any;
        sourceEntityId: any;
    } | null;
    sendSlidesTo(targetTool: any, targetSlides: any): void;
    dispatchTransfer(targetTool: any, items: any, mode?: string): void;
    revealClass(slide: any, index: any, blockKey?: string): string;
    renderSlideBody(slide: any, curIdx?: number): string;
    renderFreeBlocksHtml(slide: any, curIdx: any): string;
    addSmartSlidePreset(presetId: any, afterId: any): Promise<void>;
    insertFreeBlockAt(slide: any, kind: any, clientX: any, clientY: any): Promise<void>;
    getEmbedRoomCandidates(): any[];
    renderEmbedPickerListHtml(rooms?: any[]): any;
    renderEmbedPickerHtml(slide: any, opts?: {}): string;
    refreshEmbedPickerList(): void;
    showEmbedPickerError(message: any): void;
    createAndBindEmbedRoom(slide: any, rawTool: any): Promise<void>;
    bindEmbedFromInput(slide: any, rawValue: any): Promise<void>;
    bindEmbedPickerEvents(embedHost: any, slide: any): void;
    buildDeckInlinePickerOptions(slide: any, freeBlock?: null): {
        server: any;
        getHeaders: () => any;
        shadowRoot: any;
        enableSlash: boolean;
        preserveContextTokens: boolean;
        resolveToken: (raw: any) => any;
        onOpenFinder: () => any;
        onOpenView: (view: any) => any;
        onInsertImage: (item: any) => void;
        onUploadImage: (file: any) => Promise<void>;
        getExtraItems: (mode: any) => any[];
        onAction: (item: any, { el: targetEl }: {
            el: any;
        }) => void;
    };
    renderMasterDrawer(slide: any, curIdx: any, total: any): string;
    renderModal(slide: any): string;
    render(): void;
    resolveEmbeddedArkDoc(slide: any): any;
    dispatchEmbeddedArkOp(roomId: any, op: any): Promise<void>;
    mountEmbedHost(slide: any, theme: any): void;
    wireEvents(slide: any, revealTotal: any): void;
    applySuggestedEdit(review: any): Promise<boolean>;
}
