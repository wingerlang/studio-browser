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
 * @param {{
 *  getServer?: () => string,
 *  getHeaders?: () => Record<string, string>,
 *  getHostEl?: () => HTMLElement | null,
 *  getCoreActions?: (() => Promise<{ actions?: Array<Record<string, unknown>>, unlockedActionIds?: string[] } | null>) | null,
 *  onOpenDoc?: ((docId: string | { id: string, tool?: string, adminKey?: string }, tool?: string) => unknown | Promise<unknown>) | null,
 *  toolUrl?: ((id: string, targetTool?: string) => string) | null,
 *  onCountsChanged?: ((counts: { openTodoCount: number, unreadCount: number }) => void) | null,
 *  onToast?: ((msg: string) => void) | null
 * }} [opts]
 */
export declare function createMyInboxController({ getServer, getHeaders, getHostEl, getCoreActions, onOpenDoc, toolUrl, onCountsChanged, onToast }?: {
    getServer?: () => string;
    getHeaders?: () => Record<string, string>;
    getHostEl?: () => HTMLElement | null;
    getCoreActions?: (() => Promise<{
        actions?: Array<Record<string, unknown>>;
        unlockedActionIds?: string[];
    } | null>) | null;
    onOpenDoc?: ((docId: string | {
        id: string;
        tool?: string;
        adminKey?: string;
    }, tool?: string) => unknown | Promise<unknown>) | null;
    toolUrl?: ((id: string, targetTool?: string) => string) | null;
    onCountsChanged?: ((counts: {
        openTodoCount: number;
        unreadCount: number;
    }) => void) | null;
    onToast?: ((msg: string) => void) | null;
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
