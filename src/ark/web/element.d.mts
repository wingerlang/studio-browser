export declare class EmergensArk extends HTMLElement {
    root: ShadowRoot;
    doc: any;
    me: any;
    rt: any;
    localTheme: any;
    themePopOpen: boolean;
    colorPopOpen: boolean;
    sendPopOpen: boolean;
    freezePopOpen: boolean;
    ruleDraft: {
        op: string;
        value: string;
        value2: string;
        bg: string;
        bold: boolean;
    };
    modalKind: string | null;
    cellHistoryKey: string | null;
    _measureCtx: CanvasRenderingContext2D | null;
    reportTab: string;
    saveState: string;
    lastSavedAt: number | null;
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
    toastMsg: string;
    toastTimer: number | null;
    activeCell: {
        col: number;
        row: number;
    };
    selAnchor: {
        col: number;
        row: number;
    };
    selFocus: {
        col: number;
        row: number;
    };
    extraSelections: any[];
    editingKey: any;
    editingDraft: string;
    isDraggingSel: boolean;
    isDraggingFill: boolean;
    fillEnd: {
        col: number;
        row: number;
    } | {
        col: number;
        row: number;
    } | {
        col: number;
        row: number;
    } | null;
    dragFreeze: {
        axis: string;
        target: any;
        colLeft: number[];
        rowTop: number[];
    } | null;
    internalClipboard: any;
    quickCalcPop: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
        rangeRef: string;
        belowKey: string;
        rightKey: string;
        numCount: number;
        fn: string;
    } | null;
    pendingPlacement: {
        formula: string;
        label: string;
        display: any;
    } | null;
    lastPaste: any;
    lastFillDrag: any;
    toastAction: any;
    acState: any;
    smartEqState: any;
    formulaPreview: any;
    whatIf: any;
    whatIfPreviewDoc: any;
    goalSeek: {
        sheetId: any;
        targetKey: string;
        targetColType: any;
        label: string;
        currentDisplay: any;
        targetValueInput: string;
        byKey: any;
        candidates: {
            key: any;
            label: any;
            value: any;
        }[];
        customByMode: boolean;
        result: null;
    } | null;
    goalSeekPreviewDoc: any;
    scenarioPopOpen: boolean;
    showScenarioDiff: boolean;
    scenarioDraftName: string;
    xrayPinned: boolean;
    xrayAltHeld: boolean;
    externalUsages: any[];
    _whereUsedFetchedAt: number;
    _pointingRef: any;
    _arrowPick: {
        anchorCol: number;
        anchorRow: number;
        focusCol: number;
        focusRow: number;
        start: any;
        end: any;
        inputEl: any;
    } | null;
    _heldArrowKeys: Set<any>;
    remoteCursors: Map<any, any>;
    _lastCursorSent: number;
    _evalCache: any;
    _evalDocRef: any;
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
    _pendingNamedRange: string | null;
    _detachRefPicker: (() => void) | null;
    _detachCellRefPicker: (() => void) | null;
    _graphCatalog: {
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        links: any[];
        media: any;
        samples: any;
    } | null;
    _activeImpulses: {
        sheetId: any;
        sourceKeys: any;
        targetKeys: any;
        edges: any;
        fading: boolean;
    } | null;
    _impulseFadeTimer: number | null;
    _impulseClearTimer: number | null;
    dismissedTableBarId: any;
    _patternConfirmEl: HTMLDivElement | null;
    _patternConfirmNav: ((e: any) => void) | null;
    _suppressEditorBlurCommit: boolean;
    tableFilters: Map<any, any>;
    activeTableFilterPop: any;
    chartsCollapsed: boolean;
    expandedChartId: any;
    selectedChartId: any;
    editingChartRangeId: any;
    isPickingChartRange: boolean;
    chartPickAnchor: {
        col: number;
        row: number;
    } | null;
    chartPickFocus: {
        col: number;
        row: number;
    } | {
        col: number;
        row: number;
    } | null;
    chartDrag: {
        chartId: any;
        el: Element;
        scale: number;
        startX: any;
        startY: any;
        origLeft: number;
        origTop: number;
        lastX: number;
        lastY: number;
    } | null;
    chartResize: {
        chartId: any;
        el: Element;
        scale: number;
        startX: any;
        startY: any;
        startW: any;
        startH: any;
        lastW: any;
        lastH: any;
    } | null;
    dockChartHeight: number;
    sortPopOpen: boolean;
    sortDraft: {
        axis: string;
        scope: string;
        keepHeaderRow: boolean;
        keepHeaderCol: boolean;
    };
    editingColHeader: any;
    _suppressColRenameBlur: boolean;
    editingSheetTabId: any;
    _suppressTabRenameBlur: boolean;
    gridZoom: number;
    fxExpanded: boolean;
    _applyingLocalOp: boolean;
    _lastDocSig: string;
    _renderedTableBarId: any;
    _liveUpdatedKeys: Set<any>;
    _livePulseTimer: number | null;
    _ctrlClickCandidate: {
        col: number;
        row: number;
        key: any;
        td: Element;
        wasInSelection: boolean;
        moved: boolean;
        prevAnchor: {
            col: number;
            row: number;
        };
        prevFocus: {
            col: number;
            row: number;
        };
        prevExtras: any[];
    } | null;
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
        arkCells: any;
        at: number;
    } | null;
    _onFocusIn: () => void;
    _onKeyDown: (e: any) => void;
    _onKeyUp: (e: any) => void;
    _onWindowBlur: () => void;
    _onCopy: (e: any) => void;
    _onCut: (e: any) => void;
    _onPaste: (e: any) => void;
    _onPointerMove: (e: any) => void;
    _onPointerUp: () => void;
    _onPointerCancel: () => void;
    _onShellPointerDown: (e: any) => void;
    _onCommandCollect: (e: any) => void;
    _onCommandAction: (e: any) => void;
    _initialized: boolean | undefined;
    frameEl: HTMLDivElement | undefined;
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
    _unbindHistory: (() => void) | null | undefined;
    _detachChips: (() => void) | null | undefined;
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null | undefined;
    _detachReviewToolbar: (() => void) | null | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    _demoCache: {
        src: any;
        out: any;
    } | null | undefined;
    isDraggingPointRef: boolean | undefined;
    lastEvalCells: any;
    constructor();
    static get observedAttributes(): string[];
    get server(): string;
    get apiBase(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    get inStudio(): boolean;
    connectedCallback(): void;
    loadGraphCatalog(): Promise<{
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        links: any[];
        media: any;
        samples: any;
    } | null>;
    disconnectedCallback(): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    initLocalDoc(): void;
    connect(): void;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    activeSheet(): any;
    isDemoAnonymized(): boolean;
    workingDoc(): any;
    activeNamedRanges(): any[];
    evaluatedWorkbook(): any;
    evaluatedSheet(sheetId?: null): any;
    sendOp(op: any, { recordUndo, skipRender, fromLiveSync }?: {
        fromLiveSync?: boolean | undefined;
        recordUndo?: boolean | undefined;
        skipRender?: boolean | undefined;
    }): boolean;
    isUndoableOp(op: any): boolean;
    buildInverseOp(prevDoc: any, op: any): any;
    undo(): Promise<void>;
    redo(): Promise<void>;
    saveNow(): Promise<boolean>;
    updateSaveUi(): void;
    showToast(msg: any, action?: null): void;
    emitSourceUpdated(): void;
    isEditingFocusedElement(): boolean;
    selectionBounds(): {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    };
    getAllSelectionBounds(): {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    }[];
    isCellSelected(col: any, row: any): boolean;
    isColSelected(col: any): boolean;
    isRowSelected(row: any): boolean;
    selectionRangeRef(): string;
    selectedKeys(): string[];
    setSelection(col: any, row: any, extend?: boolean, { addRange, keepExtras }?: {
        addRange?: boolean | undefined;
        keepExtras?: boolean | undefined;
    }): void;
    stepFromActiveCell(dx: any, dy: any): {
        col: any;
        row: any;
    };
    findJumpEdge(sheet: any, col: any, row: any, dx: any, dy: any): {
        col: any;
        row: any;
    };
    broadcastCursor(): void;
    computeSelectionStats(): {
        count: number;
        numCount?: undefined;
        sum?: undefined;
        avg?: undefined;
        min?: undefined;
        max?: undefined;
    } | {
        count: number;
        numCount: number;
        sum: any;
        avg: number;
        min: number;
        max: number;
    };
    startInlineEdit(key: any, initialChar?: null): void;
    commitInlineEdit(keepFocusOnShell?: boolean, moveDir?: null): void;
    cancelInlineEdit(): void;
    handleHostKeyUp(e: any): void;
    recordArrowKeyDown(key: any): void;
    getHeldArrowMoveDir(): {
        dx: number;
        dy: number;
    } | null;
    clearXrayHold(): void;
    resetTransientDragState(): void;
    handleHostKeyDown(e: any): void;
    clearSelectedCells(): void;
    toggleStyleSelection(prop?: string): void;
    toggleBoldSelection(): void;
    patchBoldInDom(keys: any, nextBold: any): void;
    patchStyleInDom(keys: any, prop: any, nextVal: any): void;
    startColumnRename(colIdx: any): void;
    commitColumnRename(colIdx: any, rawVal: any): void;
    cancelColumnRename(): void;
    startSheetTabRename(sheetId: any): void;
    commitSheetTabRename(sheetId: any, rawVal: any): void;
    cancelSheetTabRename(): void;
    setGridZoom(nextZoomOrDir: any): void;
    measureGridTextPx(text: any, bold?: boolean): number | null;
    selectionHasMerge(sheet?: any): any;
    mergeSelectedCells(): boolean;
    unmergeSelectedCells(): boolean;
    openCellHistoryModal(key?: string): void;
    autoFitColumnWidth(colIdx: any): void;
    autoFitRowHeight(rowIdx: any): void;
    applyChartRangeHighlight(rangeStr: any): void;
    previewChartRangeLive(chartId: any, rangeStr: any): void;
    toggleKpiActiveCell(): void;
    openLiveSourceForCell(key: any): boolean;
    unlinkLiveCell(key: any): boolean;
    handleCopyEvent(e: any): void;
    copySelectionValuesOnly(e?: null): boolean;
    handleCutEvent(e: any): void;
    pasteInternal({ valuesOnly, clipOverride }?: {
        clipOverride?: null | undefined;
        valuesOnly?: boolean | undefined;
    }): boolean;
    flipLastPaste(): void;
    pasteValuesShortcut(): Promise<void>;
    handlePasteEvent(e: any): void;
    openClipboardHistory(): void;
    detectAutoSumRange(sheet: any, evalCells: any): {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
        rangeRef: string;
        belowKey: string;
        rightKey: string;
        numCount: number;
    };
    openQuickCalc(fnName?: string): void;
    placeFormulaAtCell(targetKey: any, formula: any, { bold }?: {
        bold?: boolean | undefined;
    }): void;
    activeFormulaInputEl(): Element | null;
    canPickCellForFormula(): boolean;
    insertOrUpdateFormulaRef(col: any, row: any, isDragExtend?: boolean): boolean;
    stepFormulaArrowPick(inputEl: any, target: any, dx: any, dy: any, shiftKey?: boolean): boolean;
    /** Skrollar endast den interna rutnätspanelen (.a-grid-wrap) så att yttervyn aldrig hoppar vid piltangentsteg. */
    ensureCellVisibleInGrid(key: any): void;
    updateFormulaAssist(inputEl: any, target?: string): void;
    renderSmartEqPopup(anchorInput: any): void;
    cycleSmartEqFn(step?: number): void;
    commitSmartEqSuggestion(): boolean;
    renderAutocompletePopup(anchorInput: any): void;
    executeSlashCommand(commandOrId: any, arg?: string): boolean;
    acceptAutocompleteItem(inputEl: any, idx?: null, { key }?: {
        key?: string | undefined;
    }): boolean;
    applyFormulaRefHighlights(formula: any): void;
    startWhatIfSlider(targetKey?: null): void;
    updateWhatIfValue(val: any): void;
    refreshWhatIfGrid(): void;
    commitWhatIf(): void;
    cancelWhatIf(): void;
    startGoalSeek(key?: null, { initialTarget }?: {
        initialTarget?: string | undefined;
    }): void;
    normalizeGoalTargetValue(rawInput: any, colType: any): string;
    formatGoalNum(val: any): string;
    recomputeGoalSeekPreview({ skipDomSync }?: {
        skipDomSync?: boolean | undefined;
    }): void;
    syncGoalSeekHighlights(): void;
    goalSeekPreviewText(): any;
    refreshGoalSeekBanner(): void;
    commitGoalSeek(): void;
    cancelGoalSeek(): void;
    saveScenario(nameRaw: any, { setBase, visibility }?: {
        setBase?: boolean | undefined;
        visibility?: string | undefined;
    }): void;
    applyScenario(id: any): void;
    addWidgetFromActiveCell(explicitKind?: null): void;
    renderScenarioPopoverHtml(): string;
    renderWidgetCardHtml(w: any, evalPayload: any, { canEdit, embedMode }?: {
        canEdit?: boolean | undefined;
        embedMode?: boolean | undefined;
    }): string;
    renderWidgetsStripHtml(): string;
    renderWidgetMode(themeId: any): void;
    wireScenarioAndWidgetEvents(): void;
    toggleXray(): void;
    fetchExternalUsages(): Promise<void>;
    renderXrayOverlay(): void;
    triggerDependencyImpulse(sheetId: any, impulse: any): void;
    renderImpulseOverlay(): void;
    pasteExternalTextAtSelection(text: any): void;
    applyDetectedPattern({ count, asFormula, force }?: {
        asFormula?: boolean | undefined;
        count?: number | undefined;
        force?: boolean | undefined;
    }): any;
    closePatternConfirmPopover(): void;
    triggerSmartPatternFill({ count, asFormula }?: {
        asFormula?: boolean | undefined;
        count?: number | undefined;
    }): any;
    openPatternConfirmPopover({ pat, ahead, count, asFormula }: {
        ahead: any;
        asFormula?: boolean | undefined;
        count?: number | undefined;
        pat: any;
    }): void;
    freezeSelectionToValues(): number;
    applyRepeatSameValues({ count }?: {
        count?: number | undefined;
    }): boolean;
    flipLastFillDragToRepeat(): boolean;
    applyFillDrag(): void;
    clearFreezeDragGuide(): void;
    updateFreezeDragGuide(e: any): void;
    handleGlobalPointerMove(e: any): void;
    handleGlobalPointerUp(): void;
    openSearch(): void;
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
    getWidgetStateValue(id: any): any;
    getRoomTimerValue(id: any): any;
    getRoomContextValue(): {
        doc: any;
        actorId: any;
        actor: any;
        onlineCount: number;
        onlineParticipants: any[];
        participants: {
            id: any;
            name: any;
        }[];
        joinUrl: string;
    };
    handleWidgetAction(act: any): boolean | undefined;
    applySearchState(): void;
    focusSearchMatch(idx: any): void;
    openFinder(): void;
    sendSelectionTo(targetTool: any, mode?: null): void;
    focusEntityRef(entityId: any): boolean;
    updateSelectionVisuals(): void;
    renderRemoteCursors(): void;
    syncFooterStatsDom(): void;
    renderStatsHtml(): string;
    renderQuickCalcPopoverHtml(sheet: any, evalCells: any): string;
    closeAllPopovers(): void;
    positionFixedPopovers(): void;
    renderActivePopoversHtml(sheet: any, themeId: any, palette: any): string;
    renderSortPopoverHtml(sheet: any): string;
    selectedTable(sheet: any): any;
    getTableFilterState(tableId: any): any;
    computeSheetTableVisibility(sheet: any, evalCells: any): {
        hiddenRows: Set<any>;
        tableVis: Map<any, any>;
    };
    updateTableSearchLive(tableId: any): void;
    createTableFromSelection(explicitName?: string): void;
    createChartFromSelection(explicitTitle?: string, explicitTableId?: null): void;
    sendChartToDeck(chartId: any): void;
    syncTableSelectionUi(forceRebuild?: boolean): void;
    buildTableBarElement(sheet: any, tbl: any): HTMLDivElement;
    renderTableFilterPopoverHtml(sheet: any): string;
    renderChartsDockHtml(sheet: any, themeId: any): string;
    renderOverlayChartsHtml(sheet: any, themeId: any, colLeft: any, rowTop: any, scale?: number): string;
    renderCellInner(sheet: any, colIdx: any, rowIdx: any, key: any, evalCells: any, themeId: any, databarPct?: number, condStyle?: null, databarAxis?: string): string;
    render(): void;
    renderModal(): string;
    handleShellPointerDown(e: any): void;
    bindEvents(): void;
    wireTableAndChartEvents(sheet: any, evalCells: any): void;
    applySuggestedEdit(review: any): boolean;
}
