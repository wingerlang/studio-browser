export declare const EDITABLE_CE_SEL = "[contenteditable=\"true\"], [contenteditable=\"plaintext-only\"]";
/**
 * Samlar och filtrerar inbäddningsbara rum från Graph-katalogen och öppna Space-flikar.
 */
export declare function collectEmbedRoomCandidates({ catalogLinks, liveDocs, currentRoomId, query, toolFilter }?: {
    catalogLinks?: never[] | undefined;
    currentRoomId?: string | undefined;
    liveDocs?: never[] | undefined;
    query?: string | undefined;
    toolFilter?: string | undefined;
}): any[];
/**
 * Beräknar atomär `slide.moveBlocks`-operation vid piltangents-nudge av markerade block.
 */
export declare function computeNudgeMoveBlocksOp({ slide, selectedBlockIds, key, stepPx, slideRect }?: {
    slideRect?: null | undefined;
    stepPx?: number | undefined;
}): {
    type: string;
    slideId: any;
    freeBlockPatches: {
        id: string;
        x: number;
        y: number;
    }[];
    offsetsPatch?: {} | undefined;
} | null;
/**
 * Avgör vilket steg i Esc-hierarkin som ska köras.
 */
export declare function resolveDeckEscapeAction({ hasSuiteModal, hasRefPopover, modalKind, themePopOpen, embedPickerOpen, activeEditable, selectedBlockCount, hasActiveFreeBlock, selectedThumbCount, hasInsertTool, presenting }?: {
    activeEditable?: boolean | undefined;
    embedPickerOpen?: boolean | undefined;
    hasActiveFreeBlock?: boolean | undefined;
    hasInsertTool?: boolean | undefined;
    hasRefPopover?: boolean | undefined;
    hasSuiteModal?: boolean | undefined;
    modalKind?: null | undefined;
    presenting?: boolean | undefined;
    selectedBlockCount?: number | undefined;
    selectedThumbCount?: number | undefined;
    themePopOpen?: boolean | undefined;
}): "blur-editable" | "clear-selection" | "close-modal" | "exit-present" | "ignore" | "none" | "ref-popover";
declare const BaseHtmlElement: {
    new (): HTMLElement;
    prototype: HTMLElement;
};
export declare class EmergensDeck extends BaseHtmlElement {
    root: ShadowRoot;
    doc: any;
    me: any;
    rt: any;
    localSlideId: any;
    presenting: boolean;
    modalKind: string | null;
    masterTab: string;
    insertTool: any;
    pendingFocusFreeBlockId: any;
    pendingFocusSelector: string | null;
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
    upcomingSyncing: boolean;
    upcomingStatus: string | null;
    lastRxIds: Set<any>;
    lastAnimatedSlideId: any;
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
    saveState: string;
    docAccess: any;
    docBar: {
        sync: () => void;
        closeMenu: () => void;
        destroy: () => void;
        openPalette: (opts?: {}) => any;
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
    } | null;
    docBarEl: HTMLDivElement | null;
    timerInterval: number | null;
    _clockInterval: any;
    _clockStepMs: number;
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null;
    localTheme: any;
    themePopOpen: boolean;
    connectTimedOut: boolean;
    connectError: string;
    rescueCreating: boolean;
    _connectTimer: number | null;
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
    availableSources: any[] | null;
    availableSourcesLoading: boolean;
    graphResolved: Map<any, any>;
    _graphPending: Set<any>;
    _graphCatalog: {
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        links: any[];
        media: any;
        samples: any;
    } | null;
    _unbindChips: (() => void) | null;
    _crdtMap: Map<any, any>;
    _toastTimer: number | null;
    _lastTidyMode: "column" | "grid" | "row" | null;
    _lastTidySelSig: string;
    _layoutAnimTimer: number | null;
    _lastPasteKey: string;
    _pasteRepeatCount: number;
    _lastCopyRecord: {
        entry: {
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
        };
        at: number;
    } | {
        entry: {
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
        };
        at: number;
    } | {
        entry: {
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
        };
        at: number;
    } | {
        entry: {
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
        };
        at: number;
    } | null;
    _onFocusIn: () => void;
    _onPointerDownMark: () => void;
    _isDraggingBlock: boolean;
    _activeDragCleanup: (() => void) | null;
    _deferredDocRender: boolean;
    _onKeyDown: (e: any) => void;
    _onPaste: (e: any) => void;
    _catalogLoading: boolean | undefined;
    _initialized: boolean | undefined;
    shell: HTMLDivElement | undefined;
    _detachReviewToolbar: (() => void) | null | undefined;
    _onCommandCollect: ((e: any) => void) | undefined;
    _onCopy: ((e: any) => void) | undefined;
    _detachTextFormat: (() => void) | null | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    _pendingSelectNewClones: {
        slideId: any;
        beforeIds: Set<any>;
    } | {
        slideId: any;
        beforeIds: Set<any>;
    } | null | undefined;
    _embedCache: any;
    editingQrBlockId: any;
    constructor();
    graphHeaders(): {
        'content-type': string;
    };
    csrfHeaders(): {
        'X-CSRF-TOKEN': string;
        'X-XSRF-TOKEN': string;
    };
    ensureGraphCatalog(force?: boolean): {
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        links: any[];
        media: any;
        samples: any;
    } | null;
    uploadWorkspaceImage(file: any): Promise<{
        url: any;
        title: any;
    } | null>;
    insertImageFreeBlock(slide: any, item: any): Promise<void>;
    resolveGraphTokensAsync(tokens?: any[]): Promise<void>;
    fetchLiveSourceView(binding: any, { force }?: {
        force?: boolean | undefined;
    }): Promise<void>;
    loadAvailableSources({ force }?: {
        force?: boolean | undefined;
    }): Promise<void>;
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
        footer: string;
        leftZone: string;
        rightZone: string;
        showDeckTitleInFooter: boolean;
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
            footer: {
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
    openSearch(): void;
    openFinder(): void;
    getDeckStageRect(): {
        width: number;
        height: number;
    };
    copySelectedFreeBlocks(e?: null, { overrideBlockIds, silentToast }?: {
        overrideBlockIds?: null | undefined;
        silentToast?: boolean | undefined;
    }): boolean;
    copyLayoutBlock(key: any, blockEl?: null, e?: null, { silentToast }?: {
        silentToast?: boolean | undefined;
    }): boolean;
    copyDeckSlides(slides: any, e?: null, { silentToast }?: {
        silentToast?: boolean | undefined;
    }): boolean;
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
    applyChipTokenEdit({ parentEditable, chipEl, oldRaw, nextValue, occurrence }: {
        chipEl: any;
        nextValue: any;
        occurrence?: number | undefined;
        oldRaw: any;
        parentEditable: any;
    }): void;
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
        catalog: {};
        canEdit: boolean;
    };
    applyAiBatch(ops: any, { label }?: {
        label?: string | undefined;
    }): Promise<{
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
    focusEditableElement(el: any, { atEnd }?: {
        atEnd?: boolean | undefined;
    }): void;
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
    disconnectedCallback(): void;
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
    renderChromeTokens(val: any, slide?: null, idx?: number): string;
    getWidgetStateValue(id: any): any;
    getRoomTimerValue(id: any): any;
    collectParticipants(): any[];
    getRoomContextValue(): {
        doc: any;
        actorId: any;
        actor: any;
        onlineCount: number;
        onlineParticipants: any[];
        participants: any[];
        roomUrl: string;
    };
    updateOnlineChips(): void;
    handleWidgetAction(act: any): Promise<any> | undefined;
    rich(val: any, slide?: null, idx?: number): string;
    resolveUpcomingDisplay(slide: any): any[];
    makeSnapshot(): {
        title: any;
        theme: any;
        master: any;
        context: any;
        slides: any;
        activeSlideId: any;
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
    blockAttrs(slide: any, key: any): string;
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
        sourceRoomId: string;
        sourceEntityId: any;
    } | null;
    sendSlidesTo(targetTool: any, targetSlides: any): void;
    revealClass(slide: any, index: any, blockKey?: string): string;
    renderSlideBody(slide: any, curIdx?: number): string;
    buildZoneMeta(zone?: {}, { isSide }?: {
        isSide?: boolean | undefined;
    }): {
        cls: string;
        style: string;
    };
    renderSlideNumberBadge(m: any, curIdx: any, total: any, position: any): string;
    renderAutoBadgeHtml(slide: any): string;
    renderFreeBlocksHtml(slide: any, curIdx: any): string;
    addSmartSlidePreset(presetId: any, afterId: any): Promise<void>;
    insertFreeBlockAt(slide: any, kind: any, clientX: any, clientY: any): Promise<void>;
    getEmbedRoomCandidates(): any[];
    renderEmbedPickerListHtml(rooms?: any[]): string;
    renderEmbedPickerHtml(slide: any, { isOverlay }?: {
        isOverlay?: boolean | undefined;
    }): string;
    refreshEmbedPickerList(): void;
    showEmbedPickerError(message: any): void;
    createAndBindEmbedRoom(slide: any, rawTool: any): Promise<void>;
    bindEmbedFromInput(slide: any, rawValue: any): Promise<void>;
    bindEmbedPickerEvents(embedHost: any, slide: any): void;
    buildDeckInlinePickerOptions(slide: any, freeBlock?: null): {
        server: string;
        getHeaders: () => {
            'content-type': string;
        };
        shadowRoot: ShadowRoot;
        enableSlash: boolean;
        onOpenFinder: () => void;
        onOpenView: (view: any) => void;
        onInsertImage: (item: any) => void;
        onUploadImage: (file: any) => Promise<void>;
        getExtraItems: (mode: any) => ({
            kind: string;
            actionId: string;
            payload: string;
            label: string;
            detail: string;
        } | {
            kind: string;
            label: string;
            detail: string;
            insertText: string;
            actionId?: undefined;
        } | {
            insertText?: undefined;
            kind: string;
            actionId: string;
            label: string;
            detail: string;
        })[];
        onAction: (item: any, { el }: {
            el: any;
        }) => void;
    };
    renderMasterDrawer(slide: any, curIdx: any, total: any): string;
    renderModal(slide: any): string;
    render(): void;
    wireEvents(slide: any, revealTotal: any): void;
    applySuggestedEdit(review: any): boolean;
}
export {};
