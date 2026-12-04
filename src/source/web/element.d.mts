export declare class EmergensSource extends HTMLElement {
    root: ShadowRoot;
    doc: any;
    me: any;
    rt: any;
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
    activeViewId: string;
    activeCategory: string;
    activeKindFilter: string;
    layoutOverride: any;
    searchQuery: string;
    addMenuOpen: boolean;
    rulesOpen: boolean;
    inspectedId: any;
    pendingAttachObjectId: any;
    modalKind: any;
    draftKind: string;
    exportTab: string;
    selectedIds: Set<any>;
    lastClickedId: any;
    statusBanner: string;
    catalog: any[];
    catalogLoading: boolean;
    catalogOnlyStarred: boolean;
    catalogSearch: string;
    localStars: Set<any>;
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
    _connectRescueTimer: number | null;
    _unbindShortcuts: (() => void) | null;
    _unbindRemoteUndo: any;
    _onKeyDown: (e: any) => void;
    _onDocClick: () => void;
    shell: HTMLDivElement | undefined;
    _onCommandCollect: ((e: any) => void) | undefined;
    _detachTextFormat: (() => void) | null | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    constructor();
    static get observedAttributes(): string[];
    get server(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    get canMutate(): boolean;
    activeThemeId(): any;
    isStandaloneApp(): boolean;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    isSourceStarred(src: any): boolean;
    mergeCatalogWithLocal(serverList?: any[]): any[];
    loadCatalog(): Promise<void>;
    emitSourceUpdated(): void;
    toggleSourceStar(sourceId: any): Promise<void>;
    openSourceRoom(sourceId: any): void;
    openSourceHub(): void;
    createLocalSourceDoc({ title, template }?: {
        template?: string | undefined;
        title?: string | undefined;
    }): void;
    createNewSource({ title, template }?: {
        template?: string | undefined;
        title?: string | undefined;
    }): Promise<void>;
    initLocalDoc(targetRoomId?: string): void;
    connect(): void;
    op(payload: any): Promise<any>;
    saveNow(): Promise<void>;
    handleCommandCollect(e: any): void;
    undo(): Promise<void>;
    redo(): Promise<void>;
    authHeaders(extra?: {}): {
        'X-Requested-With': string;
    };
    uploadSingleMediaFile(file: any): Promise<{
        blobId: any;
        url: any;
        thumbUrl: any;
        mime: any;
        filename: any;
        width: any;
        height: any;
    } | null>;
    attachFileToObject(objectId: any, file: any): Promise<boolean>;
    uploadFilesToSource(fileList: any): Promise<void>;
    syncBrowserDirectory(): Promise<void>;
    sendToTarget(targetTool?: null, items?: any[]): void;
    renderKindFields(kind: any, obj?: null): string;
    extractFieldsFromForm(kind: any, fd: any): {};
    renderKindVisual(o: any, mode: any): string;
    renderObjectCard(o: any, mode: any): string;
    renderKpiSummaryBar(items: any): string;
    renderCanvasContent(items: any, mode: any): string;
    renderInspector(categories?: any[], allObjects?: any[]): string;
    renderModal(categories?: any[]): string;
    renderHub(): void;
    wireHubEvents(): void;
    render(): void;
    renderBulkDock(allObjects: any): string;
    wireEvents(visibleItems?: any[]): void;
}
