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
 * @param {{
 *  mountEl?: HTMLElement | null,
 *  hostEl?: HTMLElement | null,
 *  popoverHostEl?: HTMLElement | ShadowRoot | null,
 *  tool?: string,
 *  getRoomId?: () => string,
 *  getServer?: () => string,
 *  getAdminKey?: () => string,
 *  getTicket?: () => string,
 *  getTitle?: () => string,
 *  getAccess?: () => Record<string, unknown> | null,
 *  getSaveState?: () => 'saved' | 'dirty' | 'saving',
 *  getShareUrl?: (() => string) | null,
 *  isAdmin?: () => boolean,
 *  onRename?: ((title: string) => void) | null,
 *  onOpenDoc?: ((arg: string | { id: string, tool?: string, adminKey?: string }, tool?: string) => unknown | Promise<unknown>) | null,
 *  onImport?: (() => void) | null,
 *  onExport?: (() => void) | null,
 *  onHistory?: (() => void) | null,
 *  onAccessChanged?: ((next: unknown) => void) | null,
 *  onToast?: ((msg: string) => void) | null,
 *  canShowInbox?: (() => boolean) | null
 * }} [opts]
 */
export declare function createDocumentBarController({ mountEl, hostEl, popoverHostEl, tool, getRoomId, getServer, getAdminKey, getTicket, getTitle, getAccess, getSaveState, getShareUrl, isAdmin, onRename, onOpenDoc, onImport, onExport, onHistory, onAccessChanged, onToast, canShowInbox }?: {
    mountEl?: HTMLElement | null;
    hostEl?: HTMLElement | null;
    popoverHostEl?: HTMLElement | ShadowRoot | null;
    tool?: string;
    getRoomId?: () => string;
    getServer?: () => string;
    getAdminKey?: () => string;
    getTicket?: () => string;
    getTitle?: () => string;
    getAccess?: () => Record<string, unknown> | null;
    getSaveState?: () => 'saved' | 'dirty' | 'saving';
    getShareUrl?: (() => string) | null;
    isAdmin?: () => boolean;
    onRename?: ((title: string) => void) | null;
    onOpenDoc?: ((arg: string | {
        id: string;
        tool?: string;
        adminKey?: string;
    }, tool?: string) => unknown | Promise<unknown>) | null;
    onImport?: (() => void) | null;
    onExport?: (() => void) | null;
    onHistory?: (() => void) | null;
    onAccessChanged?: ((next: unknown) => void) | null;
    onToast?: ((msg: string) => void) | null;
    canShowInbox?: (() => boolean) | null;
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
