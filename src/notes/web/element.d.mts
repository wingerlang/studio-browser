import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
import { pageToTransferItems } from './clipboardController.mjs';
export { pageToTransferItems };
export declare class EmergensNotes extends ConceptToolElement {
    doc: any;
    me: any;
    rt: any;
    searchQuery: string;
    activeTag: string;
    activeKeepSectionId: string;
    editingSectionId: any;
    localTheme: any;
    themePopOpen: boolean;
    quickColor: string;
    modalKind: string | null;
    reportTab: string;
    slashBlockId: any;
    _tablePickerBlockId: any;
    dragBlockId: any;
    pendingTransfer: {
        targetTool: any;
        sourceTool: string;
        sourceRoomId: string;
        sourceTitle: any;
        mode: string;
        items: any;
    } | null;
    /** @type {'saved' | 'dirty' | 'saving'} */
    saveState: 'saved' | 'dirty' | 'saving';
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
    toastMsg: string;
    toastTimer: number | null;
    selectedIds: Set<any>;
    selectedBlockIds: Set<any>;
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
    remotePeers: Map<any, any>;
    _presenceClearTimer: number | null;
    _lastPresenceSig: string;
    _crdtMap: Map<any, any>;
    graphResolved: Map<any, any>;
    _graphPending: Set<any>;
    _graphCatalog: any;
    _unbindChips: (() => void) | null;
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null;
    _detachQuickPicker: any;
    _detachReviewToolbar: (() => void) | null;
    _livingProse: {
        session: {
            setValue: (targetOrToken: any, nextValue: any) => {
                value?: undefined;
                docId?: undefined;
                sheetId?: undefined;
                cellKey?: undefined;
                baseValue?: undefined;
                ok: boolean;
                blocked: boolean;
                error: string | undefined;
            } | {
                blocked?: undefined;
                error?: undefined;
                ok: boolean;
                docId: any;
                sheetId: any;
                cellKey: string;
                value: number;
                baseValue: number;
            };
            reset: () => boolean;
            hasOverrides: () => boolean;
            getOverrides: () => {
                docId: string;
                docTitle: string;
                sheetId: string;
                cellKey: string;
                value: number;
                raw: string;
                baseRaw: string;
                baseValue: number;
                label: string;
            }[];
            getOverride: (docId: any, sheetId: any, cellKeyArg: any) => {
                docId: string;
                docTitle: string;
                sheetId: string;
                cellKey: string;
                value: number;
                raw: string;
                baseRaw: string;
                baseValue: number;
                label: string;
            } | null;
            getSandboxedArkDoc: (docId: any) => any;
            getSandboxedDocsList: () => {
                id: string;
                state: any;
                access: any;
            }[];
            resolveToken: (rawToken: any) => {
                target?: undefined;
                unit?: undefined;
                title?: undefined;
                label?: undefined;
                docId?: undefined;
                sheetId?: undefined;
                chartType?: undefined;
                range?: undefined;
                cellKey?: undefined;
                baseValue?: undefined;
                kind: string;
                ok: boolean;
                blocked: boolean;
                value: number;
                display: string | undefined;
                min: number;
                max: number;
                step: number;
                dirty: boolean;
                dataset?: undefined;
                isArkNumeric?: undefined;
            } | {
                title?: undefined;
                chartType?: undefined;
                range?: undefined;
                kind: string;
                ok: boolean;
                blocked: boolean;
                docId: any;
                sheetId: any;
                cellKey: string | undefined;
                target: string;
                value: number | undefined;
                baseValue: number | undefined;
                dirty: boolean;
                min: number;
                max: number;
                step: number;
                unit: string;
                label: string;
                display: string;
                dataset?: undefined;
                isArkNumeric?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                value?: undefined;
                min?: undefined;
                max?: undefined;
                step?: undefined;
                label?: undefined;
                docId?: undefined;
                sheetId?: undefined;
                dirty?: undefined;
                range?: undefined;
                cellKey?: undefined;
                baseValue?: undefined;
                kind: string;
                ok: boolean;
                blocked: boolean;
                chartType: string;
                title: string;
                dataset: {
                    labels: never[];
                    series: never[];
                    min: number;
                    max: number;
                    sumFirst: number;
                    isEmpty: boolean;
                };
                display: string | undefined;
                isArkNumeric?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                value?: undefined;
                min?: undefined;
                max?: undefined;
                step?: undefined;
                label?: undefined;
                dirty?: undefined;
                cellKey?: undefined;
                baseValue?: undefined;
                kind: string;
                ok: boolean;
                blocked: boolean;
                docId: any;
                sheetId: any;
                range: string | undefined;
                chartType: string;
                title: string;
                dataset: Record<string, any>;
                display: string;
                isArkNumeric?: undefined;
            } | {
                target?: undefined;
                unit?: undefined;
                min?: undefined;
                max?: undefined;
                title?: undefined;
                step?: undefined;
                label?: undefined;
                docId?: undefined;
                sheetId?: undefined;
                chartType?: undefined;
                range?: undefined;
                cellKey?: undefined;
                baseValue?: undefined;
                dataset?: undefined;
                kind: string;
                ok: boolean;
                blocked: boolean;
                value: any;
                display: string;
                dirty: boolean;
                isArkNumeric: boolean;
            } | null;
            buildProposals: ({ title, author }?: {
                author?: null | undefined;
                title?: string | undefined;
            }) => {
                arkDocId: any;
                docTitle: string;
                diff: {
                    ok: boolean;
                    proposedDoc: Record<string, any>;
                    changedInputs: {
                        sheetId: any;
                        sheetName: string;
                        key: string;
                        label: any;
                        beforeRaw: string;
                        afterRaw: string;
                    }[];
                    impactedOutputs: {
                        sheetId: any;
                        sheetName: string;
                        key: string;
                        label: any;
                        baseDisplay: string;
                        proposedDisplay: string;
                        delta: number;
                        pct: number | null;
                        direction: string;
                        isKpi: boolean;
                    }[];
                    assertions: {
                        total: number;
                        beforeFailed: number;
                        afterFailed: number;
                        newlyBroken: any[];
                        newlyFixed: any[];
                    };
                    headline: string;
                };
                op: {
                    type: string;
                    id: string;
                    title: string;
                    summary: string;
                    source: string;
                    author: {
                        id: string;
                        name: string;
                    };
                    ops: {
                        type: string;
                        sheetId: any;
                        changes: any;
                    }[];
                };
            }[];
            sendProposals: (opts?: {}) => Promise<{
                ok: boolean;
                sent: never[];
                error: string;
            } | {
                error?: undefined;
                ok: boolean;
                sent: {
                    arkDocId: any;
                    docTitle: string;
                    diff: {
                        ok: boolean;
                        proposedDoc: Record<string, any>;
                        changedInputs: {
                            sheetId: any;
                            sheetName: string;
                            key: string;
                            label: any;
                            beforeRaw: string;
                            afterRaw: string;
                        }[];
                        impactedOutputs: {
                            sheetId: any;
                            sheetName: string;
                            key: string;
                            label: any;
                            baseDisplay: string;
                            proposedDisplay: string;
                            delta: number;
                            pct: number | null;
                            direction: string;
                            isKpi: boolean;
                        }[];
                        assertions: {
                            total: number;
                            beforeFailed: number;
                            afterFailed: number;
                            newlyBroken: any[];
                            newlyFixed: any[];
                        };
                        headline: string;
                    };
                    op: {
                        type: string;
                        id: string;
                        title: string;
                        summary: string;
                        source: string;
                        author: {
                            id: string;
                            name: string;
                        };
                        ops: {
                            type: string;
                            sheetId: any;
                            changes: any;
                        }[];
                    };
                }[];
            }>;
            getSnapshot: () => {
                active: boolean;
                count: number;
                headline: string;
                overrides: {
                    docId: string;
                    docTitle: string;
                    sheetId: string;
                    cellKey: string;
                    value: number;
                    raw: string;
                    baseRaw: string;
                    baseValue: number;
                    label: string;
                }[];
            };
        };
        resolveTokenForRender: (raw: any) => {
            target?: undefined;
            unit?: undefined;
            title?: undefined;
            label?: undefined;
            docId?: undefined;
            sheetId?: undefined;
            chartType?: undefined;
            range?: undefined;
            cellKey?: undefined;
            baseValue?: undefined;
            kind: string;
            ok: boolean;
            blocked: boolean;
            value: number;
            display: string | undefined;
            min: number;
            max: number;
            step: number;
            dirty: boolean;
            dataset?: undefined;
            isArkNumeric?: undefined;
        } | {
            title?: undefined;
            chartType?: undefined;
            range?: undefined;
            kind: string;
            ok: boolean;
            blocked: boolean;
            docId: any;
            sheetId: any;
            cellKey: string | undefined;
            target: string;
            value: number | undefined;
            baseValue: number | undefined;
            dirty: boolean;
            min: number;
            max: number;
            step: number;
            unit: string;
            label: string;
            display: string;
            dataset?: undefined;
            isArkNumeric?: undefined;
        } | {
            target?: undefined;
            unit?: undefined;
            value?: undefined;
            min?: undefined;
            max?: undefined;
            step?: undefined;
            label?: undefined;
            docId?: undefined;
            sheetId?: undefined;
            dirty?: undefined;
            range?: undefined;
            cellKey?: undefined;
            baseValue?: undefined;
            kind: string;
            ok: boolean;
            blocked: boolean;
            chartType: string;
            title: string;
            dataset: {
                labels: never[];
                series: never[];
                min: number;
                max: number;
                sumFirst: number;
                isEmpty: boolean;
            };
            display: string | undefined;
            isArkNumeric?: undefined;
        } | {
            target?: undefined;
            unit?: undefined;
            value?: undefined;
            min?: undefined;
            max?: undefined;
            step?: undefined;
            label?: undefined;
            dirty?: undefined;
            cellKey?: undefined;
            baseValue?: undefined;
            kind: string;
            ok: boolean;
            blocked: boolean;
            docId: any;
            sheetId: any;
            range: string | undefined;
            chartType: string;
            title: string;
            dataset: Record<string, any>;
            display: string;
            isArkNumeric?: undefined;
        } | {
            target?: undefined;
            unit?: undefined;
            min?: undefined;
            max?: undefined;
            title?: undefined;
            step?: undefined;
            label?: undefined;
            docId?: undefined;
            sheetId?: undefined;
            chartType?: undefined;
            range?: undefined;
            cellKey?: undefined;
            baseValue?: undefined;
            dataset?: undefined;
            kind: string;
            ok: boolean;
            blocked: boolean;
            value: any;
            display: string;
            dirty: boolean;
            isArkNumeric: boolean;
        } | null;
        syncDom: (rootNode: any) => void;
        syncChartsInRoot: (rootNode?: any) => void;
        syncSandboxBar: (rootNode?: any) => void;
        sendProposals: (optsArg: any) => Promise<{
            ok: boolean;
            sent: never[];
            error: string;
        } | {
            error?: undefined;
            ok: boolean;
            sent: {
                arkDocId: any;
                docTitle: string;
                diff: {
                    ok: boolean;
                    proposedDoc: Record<string, any>;
                    changedInputs: {
                        sheetId: any;
                        sheetName: string;
                        key: string;
                        label: any;
                        beforeRaw: string;
                        afterRaw: string;
                    }[];
                    impactedOutputs: {
                        sheetId: any;
                        sheetName: string;
                        key: string;
                        label: any;
                        baseDisplay: string;
                        proposedDisplay: string;
                        delta: number;
                        pct: number | null;
                        direction: string;
                        isKpi: boolean;
                    }[];
                    assertions: {
                        total: number;
                        beforeFailed: number;
                        afterFailed: number;
                        newlyBroken: any[];
                        newlyFixed: any[];
                    };
                    headline: string;
                };
                op: {
                    type: string;
                    id: string;
                    title: string;
                    summary: string;
                    source: string;
                    author: {
                        id: string;
                        name: string;
                    };
                    ops: {
                        type: string;
                        sheetId: any;
                        changes: any;
                    }[];
                };
            }[];
        }>;
    };
    quickImages: any[];
    _lastCopyRecord: any;
    _liveUpdatedBlockIds: Set<any>;
    _embedSurfaceHandles: any[];
    _livePulseTimer: any;
    _lastAutoConverted: any;
    _suppressedAutoListBlocks: Set<any>;
    _onFocusIn: () => void;
    _onPointerDownMark: () => void;
    textSync: {
        schedule: (key: any, payload: any) => void;
        flush: (key?: null) => void;
        clear: () => void;
        pendingCount: () => number;
    };
    _onKeyDown: (e: any) => void;
    _initialized: boolean | undefined;
    shell: HTMLDivElement | undefined;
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
    } | undefined;
    constructor();
    static get observedAttributes(): string[];
    get server(): string;
    get apiBase(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    connectedCallback(): void;
    disconnectedCallback(): void;
    applyChipTokenEdit({ parentEditable, chipEl, oldRaw, nextValue, occurrence }: {
        chipEl: any;
        nextValue: any;
        occurrence?: number | undefined;
        oldRaw: any;
        parentEditable: any;
    }): void;
    openSearch(): void;
    openFinder(): void;
    copyNotesObject(opts: any): Promise<{
        id: any;
        kind: string;
        sourceTool: string;
        sourceTitle: string;
        preview: string;
        plainText: string;
        imageUrl: string;
        payload: any;
        pinned: boolean;
        copiedAt: number;
    } | null>;
    handleCopyEvent(e: any): void;
    handlePasteEvent(e: any): void;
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
    getSearchPeople(): {
        id: any;
        name: any;
    }[];
    applySearchState(): void;
    focusSearchMatch(idx: any): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    connect(): void;
    ensureBlockCrdt(pageId: any, blockId: any, fallbackText?: string): any;
    handleRemoteCrdt(msg: any): void;
    _setNodeHtml(node: any, html: any): void;
    _parseElementHtml(html: any): Element | null;
    graphHeaders(): {
        'content-type': string;
    };
    csrfHeaders(): {
        'X-CSRF-TOKEN': string;
        'X-XSRF-TOKEN': string;
    };
    ensureGraphCatalog(force?: boolean): any;
    resolveGraphTokensAsync(tokens?: any[]): Promise<void>;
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
    renderRichNotesHtml(raw: any): string;
    uploadWorkspaceImage(file: any): Promise<{
        url: any;
        title: any;
    } | null>;
    onLiveSourceUpdated(): void;
    syncLiveTableBlock(pageId: any, blockId: any, opts: any): Promise<boolean>;
    insertLiveTableFromCatalogItem(pageId: any, blockId: any, item: any, opts: any): Promise<boolean>;
    openLiveSourceForBlock(pageId: any, blockId: any): boolean;
    unlinkLiveBlock(pageId: any, blockId: any): boolean;
    refreshDataSource(pageId: any, block: any): Promise<void>;
    updateSaveUi(): void;
    syncHistoryButtons(): void;
    saveNow(): Promise<boolean>;
    emitSourceUpdated(): void;
    createQuickNewPage(): void;
    scheduleTextOp(key: any, op: any): void;
    flushTextOps(key?: null): void;
    isEditingFocusedElement(): boolean;
    handleEditorFocusIn(target: any): void;
    schedulePresenceClear(): void;
    sendFocusPresence(focusPageId: any, focusBlockId: any, selectionStart?: null): void;
    renderBlockPresence(): void;
    patchDomFromDoc(prevDoc: any, nextDoc: any): void;
    patchBlockDomNode(blkEl: any, pageId: any, blk: any, editable: any, focused: any, escSel: any): void;
    undo(): Promise<boolean>;
    redo(): Promise<boolean>;
    sendOp(op: any, opts: any): boolean;
    showToast(msg: any): void;
    emitTransfer(targetTool: any, payloadItems: any, mode?: string): void;
    openNotesQrModal(): void;
    openSendContextMenu(x: any, y: any, { page, block }: {
        block?: null | undefined;
        page: any;
    }): void;
    updateTimerChip(): void;
    renderBlock(pageId: any, b: any, editable: any): string;
    mountEmbeddedBlocks(): void;
    render(): void;
    bindEvents(): void;
    renderBulkBar(): void;
    getSuppressedTriggersForBlock(blockId: any): Set<any>;
    clearSuppressedTriggersForBlock(blockId: any): void;
    revertListBlockToParagraph(opts: any): boolean;
    bindBlockLiveAndListEvents(container: any): void;
    bindEventsForContainer(container: any): void;
    applySuggestedEdit(review: any): boolean;
}
