/** Skapar en gemensam HTTP-adapter mot Concept-serverns dokument-, åtkomst- och export-endpoints. */
export declare function createDocumentHostAdapter({ server, roomId, tool, getAdminKey, getTicket }?: {
    getAdminKey?: null | undefined;
    getTicket?: null | undefined;
    roomId?: string | undefined;
    server?: string | undefined;
    tool?: string | undefined;
}): {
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
/** Formaterar den kompakta texten och stilen för det enda Åtkomst-pillret. */
export declare function describeAccessPill(access: any): {
    mode: string;
    icon: string;
    label: string;
};
/**
 * Skapar en fristående controller för den gemensamma Dokument-baren.
 * Renderar in i valfritt mount-element (som döljs automatiskt av `:host([in-studio])`).
 */
export declare function createDocumentBarController({ mountEl, hostEl, popoverHostEl, tool, getRoomId, getServer, getAdminKey, getTicket, getTitle, getAccess, getSaveState, getShareUrl, isAdmin, onRename, onOpenDoc, onImport, onExport, onHistory, onAccessChanged, onToast, canShowInbox }?: {
    canShowInbox?: null | undefined;
    getSaveState?: (() => "saved") | undefined;
    getShareUrl?: null | undefined;
    hostEl?: null | undefined;
    isAdmin?: (() => true) | undefined;
    mountEl?: null | undefined;
    onAccessChanged?: null | undefined;
    onExport?: null | undefined;
    onHistory?: null | undefined;
    onImport?: null | undefined;
    onOpenDoc?: null | undefined;
    onRename?: null | undefined;
    onToast?: null | undefined;
    popoverHostEl?: null | undefined;
    tool?: string | undefined;
}): {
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
};
