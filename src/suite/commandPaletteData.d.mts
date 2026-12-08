export declare function buildQuickCreateTools({ finderHelpers, onCreateTool, unlockedTools }: {
    finderHelpers: any;
    onCreateTool: any;
    unlockedTools: any;
}): ({
    selectable: boolean;
    tags: never[];
    children: never[];
    id: string;
    category: string;
    kind: string;
    cardKind: string;
    title: string;
    subtitle: string;
    tool?: undefined;
    pulseKind?: undefined;
} | {
    cardKind?: undefined;
    selectable: boolean;
    tags: never[];
    children: never[];
    id: string;
    category: string;
    kind: string;
    tool: string;
    title: string;
    subtitle: string;
    pulseKind?: undefined;
} | {
    cardKind?: undefined;
    selectable: boolean;
    tags: never[];
    children: never[];
    id: string;
    category: string;
    kind: string;
    tool: string;
    pulseKind: string;
    title: string;
    subtitle: string;
})[];
export declare function collectRootFinderItems({ finderHelpers, getSourceDocs, unlockedTools, getWorkspaceSource, secCtx, state, quickCreateTools }: {
    finderHelpers: any;
    getSourceDocs: any;
    getWorkspaceSource: any;
    quickCreateTools: any;
    secCtx: any;
    state: any;
    unlockedTools: any;
}): any[];
export declare function getVisibleFinderItems({ finderHelpers, state, secCtx, collectRoot }: {
    collectRoot: any;
    finderHelpers: any;
    secCtx: any;
    state: any;
}): any;
export declare function findExactSubCommand(availableCommands: any, token: any): any;
export declare function getActivePaletteMode(state: any, hasFinder: any): any;
export declare function computeVisibleRows({ state, availableCommands, hasFinder, getWorkspaceSource, secCtx, visibleFinderItems }: {
    availableCommands: any;
    getWorkspaceSource: any;
    hasFinder: any;
    secCtx: any;
    state: any;
    visibleFinderItems: any;
}): {
    loading: any;
    rows: any;
    hasMixedGroups?: undefined;
} | {
    loading: boolean;
    rows: any[];
    hasMixedGroups: boolean;
};
export declare function renderPaletteShellHtml({ baseMode, query, mode, category, categories, insertModes }: {
    baseMode: any;
    categories: any;
    category: any;
    insertModes: any;
    mode: any;
    query: any;
}): string;
export declare function renderQuickCmdsHtml(pinnedCommands: any): string;
export declare function renderRowHtml(row: any, idx: any, focused: any, checkedSet: any): string;
export declare function renderListHtml({ rows, loading, hasMixedGroups, mode, cursor, checkedSet }: {
    checkedSet: any;
    cursor: any;
    hasMixedGroups: any;
    loading: any;
    mode: any;
    rows: any;
}): string;
export declare function renderCrumbHtml({ cmdSubStack, drillStack }: {
    cmdSubStack: any;
    drillStack: any;
}): string;
export declare function renderHintsHtml(mode: any): "<kbd>/</kbd> kommandon · <kbd>↑↓</kbd> navigera · <kbd>→</kbd> gå in i · <kbd>Mellanslag</kbd> markera · <kbd>Tab</kbd> läge · <kbd>Enter</kbd> kör/infoga" | "<kbd>↑↓</kbd> navigera · <kbd>Tab</kbd> komplettera · <kbd>Enter</kbd> kör · <kbd>Esc</kbd> tillbaka/stäng";
