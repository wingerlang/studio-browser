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
    saveState: string;
    docAccess: unknown;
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
    _lastTidyMode: any;
    _layoutAnimTimer: any;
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
    get server(): any;
    get roomId(): string;
    get mode(): any;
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
    exportToBoard(): void;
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
