/** Returnerar `true` när den gemensamma Ctrl+K-kommandopaletten är öppen. */
export declare function isCommandPaletteOpen(): boolean;
/** Registrerar eller avregistrerar en öppen modal-backdrop (även inne i Shadow DOM). */
export declare function trackOpenSuiteModal(backdropEl: any, isOpen?: boolean): void;
/** Returnerar `true` när Ctrl+K-paletten eller en gemensam Concept-modal (/about, /revisions, media-viewer) är öppen. */
export declare function isSuiteModalOpen(): boolean;
/** Returnerar `true` om en tangentbordshändelse kommer inifrån en gemensam palett eller svit-modal. */
export declare function isEventInsideSuiteModal(e: any): any;
/**
 * Registrerar en Concept-komponent som värd för global `Ctrl+K` / `Cmd+K`-kommandopalett.
 */
export declare function registerCommandHost(hostEl: any, getProvider?: () => {}): () => void;
export declare function listRegisteredCommandHosts(): any[];
/** Läser och rensar en väntande palett-intention (t.ex. öppna via Ctrl+K i hybrid-läge i stället för rent Infoga-läge). */
export declare function consumePendingPaletteIntent(): any;
/**
 * Samlar kapabiliteter och kontext från aktivt verktyg, `docBar`-provider samt bubblande `concept-command-collect`.
 */
export declare function collectCommandContext(hostEl: any, overrides?: {}): {
    hostEl: any;
    tool: any;
    readonly roomId: string;
    readonly server: string;
    hasFinder: boolean;
    getTitle: () => string;
    getAccess: () => any;
    isAdmin: () => boolean;
    getShareUrl: () => string;
    getTheme: () => string;
    toast: (msg: any) => any;
    getOpenTabs: () => any[];
    getHostDocs: () => any[];
    getLiveActions: () => any[];
    getMoveActions: () => any[];
    extraCommands: any[];
    save: any;
    undo: any;
    redo: any;
    openSearch: any;
    setTheme: any;
    openQr: any;
    openExport: any;
    exportFormat: any;
    openHistory: any;
    openAi: any;
    openInbox: any;
    renameDoc: any;
    listDocs: any;
    openDoc: any;
    duplicateDoc: any;
    newDoc: any;
    setAccess: any;
    inviteEmail: any;
    copyShareUrl: any;
    metadata: any;
    openShareModal: any;
    openAbout: any;
    openRevisions: any;
    openClipboard: any;
    sendToTool: any;
};
/**
 * Öppnar den gemensamma Ctrl+K-kommandopaletten & Magic Finder i angiven container.
 * @param {{
 *  mountEl?: HTMLElement | ShadowRoot | null,
 *  hostEl?: HTMLElement | null,
 *  targetTool?: string,
 *  apiBase?: string,
 *  unlockedTools?: Set<string> | null,
 *  getSourceDocs?: () => Array<{ tool: string, doc?: { title?: string }, roomId: string, title?: string }>,
 *  onInsert?: (items: unknown[], mode: string) => void | Promise<void>,
 *  onCreateTool?: ((spec: Record<string, unknown>) => void | Promise<void>) | null,
 *  initialMode?: 'hybrid' | 'insert',
 *  initialQuery?: string,
 *  contextOverrides?: Record<string, unknown> | null,
 *  finderHelpers?: {
 *   CATEGORIES?: Array<{ id: string, label: string }>,
 *   INSERT_MODES?: Array<{ id: string, label: string, hint: string }>,
 *   extractRoomSlices?: (tool: string, doc: unknown, roomId: string, title?: string) => Array<Record<string, unknown>>,
 *   extractFileSlices?: (file?: { name?: string, mimeType?: string, textContent?: string, dataUrl?: string }) => Array<Record<string, unknown>>,
 *   prepareFinderInsertItems?: (items: unknown[], mode: string) => unknown[],
 *   readLocalFile?: (file: File) => Promise<Array<Record<string, unknown>>>,
 *   listFinderProviders?: () => Array<{ search: (query: string, ctx: Record<string, unknown>) => unknown }>,
 *   fetchC3BuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>,
 *   fetchHostBuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>
 *  } | null
 * }} [opts]
 */
export declare function openCommandPalette({ mountEl, hostEl, targetTool, apiBase, unlockedTools, getSourceDocs, onInsert, onCreateTool, initialMode, initialQuery, contextOverrides, finderHelpers }?: {
    mountEl?: HTMLElement | ShadowRoot | null;
    hostEl?: HTMLElement | null;
    targetTool?: string;
    apiBase?: string;
    unlockedTools?: Set<string> | null;
    getSourceDocs?: () => Array<{
        tool: string;
        doc?: {
            title?: string;
        };
        roomId: string;
        title?: string;
    }>;
    onInsert?: (items: unknown[], mode: string) => void | Promise<void>;
    onCreateTool?: ((spec: Record<string, unknown>) => void | Promise<void>) | null;
    initialMode?: 'hybrid' | 'insert';
    initialQuery?: string;
    contextOverrides?: Record<string, unknown> | null;
    finderHelpers?: {
        CATEGORIES?: Array<{
            id: string;
            label: string;
        }>;
        INSERT_MODES?: Array<{
            id: string;
            label: string;
            hint: string;
        }>;
        extractRoomSlices?: (tool: string, doc: unknown, roomId: string, title?: string) => Array<Record<string, unknown>>;
        extractFileSlices?: (file?: {
            name?: string;
            mimeType?: string;
            textContent?: string;
            dataUrl?: string;
        }) => Array<Record<string, unknown>>;
        prepareFinderInsertItems?: (items: unknown[], mode: string) => unknown[];
        readLocalFile?: (file: File) => Promise<Array<Record<string, unknown>>>;
        listFinderProviders?: () => Array<{
            search: (query: string, ctx: Record<string, unknown>) => unknown;
        }>;
        fetchC3BuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>;
        fetchHostBuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>;
    } | null;
}): {
    close: () => void;
    handleEscape: () => void;
    isClosed: () => boolean;
    backdrop: HTMLDivElement;
} | null;
/**
 * Öppnar den enade kommandopaletten för ett registrerat Concept-verktyg (eller dess aktiva Studio-flik).
 * @param {HTMLElement | null} hostEl
 * @param {{ initialMode?: 'hybrid' | 'insert', initialQuery?: string, toggle?: boolean }} [opts]
 */
export declare function openPaletteForHost(hostEl: HTMLElement | null, { initialMode, initialQuery, toggle }?: {
    initialMode?: 'hybrid' | 'insert';
    initialQuery?: string;
    toggle?: boolean;
}): any;
export declare function openPaletteForActiveHost(opts?: {}): any;
export { BUILTIN_MASTER_COMMANDS, COMMAND_COLLECT_EVENT, registerGlobalCommand, unregisterGlobalCommand } from './commands.mjs';
