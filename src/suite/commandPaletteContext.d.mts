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
