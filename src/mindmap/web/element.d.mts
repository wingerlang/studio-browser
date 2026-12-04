export declare class EmergensMindmap extends HTMLElement {
    root: ShadowRoot;
    doc: any;
    me: any;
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
    docBarEl: Element | null;
    _lastSurfaceTheme: any;
    _lastTidySig: string;
    _lastTidyMode: "column" | "grid" | "row" | null;
    _layoutAnimTimer: number | null;
    _graphCatalog: {
        constants: any;
        ranges: any[];
        entra: any;
        streams: any;
        links: any[];
        media: any;
        samples: any;
    } | null;
    _catalogLoading: boolean;
    graphResolved: Map<any, any>;
    _unbindChips: (() => void) | null;
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null;
    _detachRefPicker: (() => void) | null;
    _toastTimer: number | null;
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
    } | null;
    _onFocusIn: () => void;
    _onPointerDownMark: () => void;
    _onKeyDown: (e: any) => void;
    _onGlobalPointerDown: (e: any) => void;
    wrapEl: Element | null | undefined;
    wmEl: Element | null | undefined;
    barEl: Element | null | undefined;
    canvasEl: Element | null | undefined;
    lassoEl: Element | null | undefined;
    bulkEl: Element | null | undefined;
    zoomBarEl: Element | null | undefined;
    footEl: Element | null | undefined;
    palettePopEl: Element | null | undefined;
    modalHostEl: Element | null | undefined;
    _onCommandCollect: ((e: any) => void) | undefined;
    _onCommandAction: ((e: any) => void) | undefined;
    _onCopy: ((e: any) => void) | undefined;
    _onPaste: ((e: any) => void) | undefined;
    _detachTextFormat: (() => void) | null | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    _unbindHistory: (() => void) | null | undefined;
    _lastNodeClick: {
        id: any;
        at: number;
    } | null | undefined;
    _justDblClicked: boolean | undefined;
    _dblResetTimer: number | undefined;
    _clickEditTimer: number | undefined;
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
    buildMindmapSubtreeSnapshot(nodeId: any, visited?: Set<any>): any;
    serializeMindmapOutline(tree: any, depth?: number): string;
    copySelectedNodes(e?: null, { overrideIds, silentToast }?: {
        overrideIds?: null | undefined;
        silentToast?: boolean | undefined;
    }): boolean;
    handleCopyEvent(e: any): void;
    pasteMindmapTreeRecursive(tree: any, parentId: any): Promise<string | null>;
    pasteClipboardEntryToMindmap(entry: any): Promise<boolean>;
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
    handleKeyDown(e: any): void;
    graphHeaders(): {
        'content-type': string;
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
    handleWidgetAction(act: any): Promise<any> | undefined;
    renderMindmapNodeText(text: any): string;
    getSearchPeople(): {
        id: any;
        name: any;
    }[];
    applySearchState(): void;
    focusSearchMatch(idx: any): void;
    bulkDeleteSelected(): void;
    animateLayoutNodes(movedIds: any, prevPositions?: {}): void;
    applyBulkSpatialLayout(kind: any, ids: any): Promise<boolean>;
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
        undo: () => Promise<any>;
        redo: () => Promise<any>;
    } | null;
    undo(): Promise<boolean>;
    redo(): Promise<boolean>;
    op(operation: any, { skipHistory }?: {
        skipHistory?: boolean | undefined;
    }): Promise<any>;
    collectSubtreeItems(nodeId?: null): any;
    sendToTarget(targetTool: any, mode?: string, nodeId?: null): void;
    openMindmapQrModal(): void;
    openNodeContextMenu(x: any, y: any, nodeId?: null): void;
    addNode(anchorId: any, { dir }?: {
        dir?: string | undefined;
    }): void;
    addNodeAtClientPoint(clientX: any, clientY: any): void;
    startEdit(id: any, initialChar?: null): void;
    navigateByArrow(key: any): void;
    exportToBoard(): void;
    convertToBoard(): void;
    fitStage(layout: any, animate?: boolean): void;
    centerStage(layout: any): void;
    centerOnNode(id: any): void;
    applyStageTransform(animate?: boolean): void;
    wireCanvasPointer(): void;
    updateSubtreeHoverHighlight(): void;
    updateTimerChip(): void;
    renderModal(): void;
    render(): void;
    renderPalettePopover(themePalette: any, curNode: any, themeDef: any): void;
}
