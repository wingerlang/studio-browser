/**
 * Delar upp Concept Core Actions deterministiskt i 3 tydliga flöden (`Att göra nu`, `Precis upplåst`, `Väntar`)
 * samt `done`, med svenska blocker-etiketter.
 */
export declare function partitionInboxActions(actions?: any[], { unlockedActionIds, now }?: {
    now?: number | undefined;
    unlockedActionIds?: never[] | undefined;
}): {
    actionable: any[];
    unlocked: any[];
    waiting: any[];
    done: any[];
};
/**
 * Skapar en fristående controller för slide-over-inkorgen `Mitt`.
 */
export declare function createMyInboxController({ getServer, getHeaders, getHostEl, getCoreActions, onOpenDoc, toolUrl, onCountsChanged, onToast }?: {
    getCoreActions?: null | undefined;
    getHeaders?: (() => {}) | undefined;
    getHostEl?: (() => HTMLElement) | undefined;
    getServer?: (() => "") | undefined;
    onCountsChanged?: null | undefined;
    onOpenDoc?: null | undefined;
    onToast?: null | undefined;
    toolUrl?: null | undefined;
}): {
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
