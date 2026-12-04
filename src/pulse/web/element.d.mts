export declare class EmergensPulse extends HTMLElement {
    root: ShadowRoot;
    doc: any;
    me: any;
    rt: any;
    view: string;
    localViz: string;
    localTheme: any;
    themePopOpen: boolean;
    soundOn: boolean;
    dupWarning: string;
    lastReactions: {};
    selectedWords: Set<any>;
    timerInterval: number | null;
    editingRespId: any;
    editingDraft: string;
    highlightWordKey: string;
    highlightTimer: number | null;
    cwPicker: any;
    freeAddKind: any;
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
    _barHtml: string;
    _bodyHtml: string;
    _footHtml: string;
    _onFocusIn: () => void;
    _onPointerDownMark: () => void;
    _onKeyDown: (e: any) => void;
    wrapEl: Element | null | undefined;
    layerEl: Element | null | undefined;
    bulkEl: Element | null | undefined;
    wmEl: Element | null | undefined;
    floatsEl: Element | null | undefined;
    barEl: Element | null | undefined;
    bodyEl: Element | null | undefined;
    footEl: Element | null | undefined;
    _onCommandCollect: ((e: any) => void) | undefined;
    _detachTextFormat: (() => void) | null | undefined;
    _unbindHistory: (() => void) | null | undefined;
    constructor();
    static get observedAttributes(): string[];
    attributeChangedCallback(name: any, _old: any, val: any): void;
    get server(): string;
    get roomId(): string;
    get mode(): string;
    connectedCallback(): void;
    disconnectedCallback(): void;
    openSearch(): void;
    openFinder(): void;
    handleCommandCollect(e: any): void;
    getSearchPeople(): {
        id: any;
        name: any;
    }[];
    applySearchState(): void;
    focusSearchMatch(idx: any): void;
    renderBulkBar(): void;
    setState(doc: any, me?: {
        id: string;
        name: string;
        role: string;
    }): void;
    spawnFloat(text: any): void;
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
    highlightMatchingWord(wordKey: any): void;
    syncWordHighlights(activeKey: any): void;
    sendToTarget(targetTool: any, mode?: string, singleWord?: string): void;
    openPulseContextMenu(x: any, y: any, word?: string): void;
    tryEchoWord(questionId: any, word: any, delta?: number): Promise<any>;
    openPulseModal(title: any, html: any): {
        close: () => void;
        el?: undefined;
    } | {
        el: Element | null;
        close: () => void;
    };
    openPulseReport(): void;
    openPulseFacilitator(): void;
    openPulseQrModal(): void;
    exportTop5(): void;
    convertToBoard(): void;
    duelCandidates(q: any): {
        id: string;
        label: any;
        meta: string;
    }[] | null;
    wordColor(word: any, idx: any): any;
    renderWordStage(words: any, vizMode: any, compact: any): string;
    openCrosswordChooser(cellBtn: any, questionId: any, rawList: any): void;
    wireFreeCanvas(): void;
    render(): void;
}
