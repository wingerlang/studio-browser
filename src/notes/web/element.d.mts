export declare function pageToTransferItems(page: any, sourceRoomId?: string): ({
    items?: undefined;
    kind: string;
    title: string;
    color: any;
    sourceTool: string;
    sourceTitle: string;
    sourceRoomId: string;
    sourceEntityId: any;
    sourcePageId: any;
    sourceBlockId: any;
    blockKind: string;
    checklistItems?: undefined;
    rows?: undefined;
} | {
    kind: string;
    title: string;
    items: any;
    checklistItems: any;
    color: any;
    sourceTool: string;
    sourceTitle: string;
    sourceRoomId: string;
    sourceEntityId: any;
    sourcePageId: any;
    sourceBlockId: any;
    blockKind: string;
    rows?: undefined;
} | {
    checklistItems?: undefined;
    kind: string;
    title: string;
    items: any;
    color: any;
    sourceTool: string;
    sourceTitle: string;
    sourceRoomId: string;
    sourceEntityId: any;
    sourcePageId: any;
    sourceBlockId: any;
    blockKind: string;
    rows?: undefined;
} | {
    checklistItems?: undefined;
    kind: string;
    title: string;
    items: any;
    rows: any;
    color: any;
    sourceTool: string;
    sourceTitle: string;
    sourceRoomId: string;
    sourceEntityId: any;
    sourcePageId: any;
    sourceBlockId: any;
    blockKind: any;
} | {
    items?: undefined;
    checklistItems?: undefined;
    rows?: undefined;
    sourceBlockId?: undefined;
    kind: string;
    title: string;
    color: any;
    sourceTool: string;
    sourceTitle: string;
    sourceRoomId: string;
    sourceEntityId: any;
    sourcePageId: any;
    blockKind: string;
})[];
export declare class EmergensNotes extends HTMLElement {
    root: ShadowRoot;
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
    dragBlockId: any;
    pendingTransfer: {
        targetTool: any;
        sourceTool: string;
        sourceRoomId: string;
        sourceTitle: any;
        mode: string;
        items: any;
    } | null;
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
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null;
    _detachQuickPicker: (() => void) | null;
    _detachReviewToolbar: (() => void) | null;
    quickImages: any[];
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
    _liveUpdatedBlockIds: Set<any>;
    _livePulseTimer: number | null;
    _lastAutoConverted: {
        pageId: any;
        blockId: any;
        itemId: string;
        trigger: string;
        fromKind: string;
    } | null;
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
    _blurAfterQuickSubmit: boolean;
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
    _unbindHistory: (() => void) | null | undefined;
    _onCommandCollect: ((e: any) => void) | undefined;
    _onCommandAction: ((e: any) => void) | undefined;
    _onCopy: ((e: any) => void) | undefined;
    _onPaste: ((e: any) => void) | undefined;
    _detachTextFormat: (() => void) | null | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    _catalogLoading: boolean | undefined;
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
    serializeBlockPlainText(blk: any): any;
    copyNotesObject({ page, pages, block, blocks, imageOnly, clipboardEvent }?: {
        block?: null | undefined;
        blocks?: null | undefined;
        clipboardEvent?: null | undefined;
        imageOnly?: boolean | undefined;
        page?: null | undefined;
        pages?: null | undefined;
    }): Promise<{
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
    cloneNotesBlockForPaste(rawBlock: any): {
        id: string;
        kind: any;
    };
    buildNotesBlocksFromEntry(entry: any): any;
    pasteClipboardEntryToNotes(entry: any): boolean;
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
    resolveGraphTokensAsync(tokens?: any[]): Promise<void>;
    getWidgetStateValue(id: any): any;
    getRoomTimerValue(id: any): any;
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
    handleWidgetAction(act: any): void;
    renderRichNotesHtml(raw: any): string;
    uploadWorkspaceImage(file: any): Promise<{
        url: any;
        title: any;
    } | null>;
    updateSaveUi(): void;
    saveNow(): Promise<boolean>;
    emitSourceUpdated(): void;
    createQuickNewPage(): void;
    scheduleTextOp(key: any, op: any): void;
    flushTextOps(key?: null): void;
    isEditingFocusedElement(): any;
    handleEditorFocusIn(target: any): void;
    schedulePresenceClear(): void;
    sendFocusPresence(focusPageId: any, focusBlockId: any, selectionStart?: null): void;
    renderBlockPresence(): void;
    /** Kirurgisk DOM-uppdatering när fjärr-patch anländer medan användaren skriver aktivt. */
    patchDomFromDoc(_prevDoc: any, nextDoc: any): void;
    patchBlockDomNode(blkEl: any, pageId: any, blk: any, editable: any, focused: any, escSel: any): void;
    buildUndoEntry(op: any): {
        undo: () => void;
        redo: () => void;
    } | null;
    undo(): Promise<boolean>;
    redo(): Promise<boolean>;
    sendOp(op: any, { skipHistory, fromLiveSync }?: {
        fromLiveSync?: boolean | undefined;
        skipHistory?: boolean | undefined;
    }): void;
    onLiveSourceUpdated(_sourceRoomId: any, _sourceDoc: any): void;
    openLiveSourceForBlock(pageId: any, blockId: any): boolean;
    unlinkLiveBlock(pageId: any, blockId: any): boolean;
    showToast(msg: any): void;
    emitTransfer(targetTool: any, payloadItems: any, mode?: string): void;
    openNotesQrModal(): void;
    openSendContextMenu(x: any, y: any, { page, block }: {
        block?: null | undefined;
        page: any;
    }): void;
    refreshDataSource(pageId: any, block: any): Promise<void>;
    updateTimerChip(): void;
    render(): void;
    renderKeepView(pages: any): string;
    renderKeepCardPreview(page: any, editable: any): any;
    renderKeepCard(page: any): string;
    renderNotebookView(filteredPages: any): string;
    renderPageEditor(page: any, editable: any): string;
    renderBlock(pageId: any, b: any, editable: any): string;
    renderModal(): string;
    bindEvents(): void;
    renderBulkBar(): void;
    getSuppressedTriggersForBlock(blockId: any): Set<any>;
    clearSuppressedTriggersForBlock(blockId: any): void;
    revertListBlockToParagraph({ pageId, blockId, itemId, currentValue, act }: {
        act?: null | undefined;
        blockId: any;
        currentValue?: string | undefined;
        itemId: any;
        pageId: any;
    }): boolean;
    bindBlockLiveAndListEvents(container: any): void;
    bindEventsForContainer(container: any): void;
    applySuggestedEdit(review: any): boolean;
}
