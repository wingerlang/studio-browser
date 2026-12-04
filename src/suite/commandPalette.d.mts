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
 */
export declare function openCommandPalette({ mountEl, hostEl, targetTool, apiBase, unlockedTools, getSourceDocs, onInsert, onCreateTool, initialMode, initialQuery, contextOverrides, finderHelpers }?: {
    apiBase?: string | undefined;
    contextOverrides?: null | undefined;
    finderHelpers?: null | undefined;
    getSourceDocs?: (() => never[]) | undefined;
    hostEl?: null | undefined;
    initialMode?: string | undefined;
    initialQuery?: string | undefined;
    mountEl?: null | undefined;
    onCreateTool?: null | undefined;
    onInsert?: (() => Promise<void>) | undefined;
    targetTool?: string | undefined;
    unlockedTools?: null | undefined;
}): {
    close: () => void;
    handleEscape: () => void;
    isClosed: () => boolean;
    backdrop: HTMLDivElement;
} | null;
/**
 * Öppnar den enade kommandopaletten för ett registrerat Concept-verktyg (eller dess aktiva Studio-flik).
 */
export declare function openPaletteForHost(hostEl: any, { initialMode, initialQuery, toggle }?: {
    initialMode?: string | undefined;
    initialQuery?: string | undefined;
    toggle?: boolean | undefined;
}): any;
export declare function openPaletteForActiveHost(opts?: {}): any;
export { BUILTIN_MASTER_COMMANDS, COMMAND_COLLECT_EVENT, registerGlobalCommand, unregisterGlobalCommand } from './commands.mjs';
