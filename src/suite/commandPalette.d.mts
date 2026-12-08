export { collectCommandContext } from './commandPaletteContext.mjs';
export { consumePendingPaletteIntent, getTopSuiteOverlay, hasOpenSuiteOverlay, isCommandPaletteOpen, isEventInsideSuiteModal, isSuiteModalOpen, listRegisteredCommandHosts, registerCommandHost, trackOpenSuiteModal } from './commandPaletteHosts.mjs';
export { BUILTIN_MASTER_COMMANDS, COMMAND_COLLECT_EVENT, registerGlobalCommand, unregisterGlobalCommand } from './commands.mjs';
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
 *  workspace?: Record<string, unknown> | Array<Record<string, unknown>> | null,
 *  contextOverrides?: Record<string, unknown> | null,
 *  finderHelpers?: {
 *   CATEGORIES?: Array<{ id: string, label: string }>,
 *   INSERT_MODES?: Array<{ id: string, label: string, hint: string }>,
 *   extractRoomSlices?: (tool: string, doc: unknown, roomId: string, title?: string) => Array<Record<string, unknown>>,
 *   extractFileSlices?: (file?: { name?: string, mimeType?: string, textContent?: string, dataUrl?: string }) => Array<Record<string, unknown>>,
 *   filterFinderItems?: (items: Array<Record<string, unknown>>, query?: string, ctx?: Record<string, unknown>) => Array<Record<string, unknown>>,
 *   searchWorkspaceFinder?: (workspaceInput: Record<string, unknown>, query?: string, ctx?: Record<string, unknown>) => Array<Record<string, unknown>>,
 *   queryWorkspaceForPalette?: (workspaceInput: Record<string, unknown> | Array<Record<string, unknown>>, query?: string, ctx?: Record<string, unknown>) => Record<string, unknown>,
 *   fetchRemoteWorkspacePaletteQuery?: (apiBase: string, query?: string, opts?: Record<string, unknown>) => Promise<Record<string, unknown> | null>,
 *   prepareFinderInsertItems?: (items: unknown[], mode: string) => unknown[],
 *   readLocalFile?: (file: File) => Promise<Array<Record<string, unknown>>>,
 *   listFinderProviders?: () => Array<{ search: (query: string, ctx: Record<string, unknown>) => unknown }>,
 *   fetchC3BuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>,
 *   fetchHostBuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>
 *  } | null
 * }} [opts]
 */
export declare function openCommandPalette({ mountEl, hostEl, targetTool, apiBase, unlockedTools, getSourceDocs, onInsert, onCreateTool, initialMode, initialQuery, workspace, contextOverrides, finderHelpers }?: {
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
    workspace?: Record<string, unknown> | Array<Record<string, unknown>> | null;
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
        filterFinderItems?: (items: Array<Record<string, unknown>>, query?: string, ctx?: Record<string, unknown>) => Array<Record<string, unknown>>;
        searchWorkspaceFinder?: (workspaceInput: Record<string, unknown>, query?: string, ctx?: Record<string, unknown>) => Array<Record<string, unknown>>;
        queryWorkspaceForPalette?: (workspaceInput: Record<string, unknown> | Array<Record<string, unknown>>, query?: string, ctx?: Record<string, unknown>) => Record<string, unknown>;
        fetchRemoteWorkspacePaletteQuery?: (apiBase: string, query?: string, opts?: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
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
 * @param {{ initialMode?: 'hybrid' | 'insert', initialQuery?: string, toggle?: boolean, workspace?: Record<string, unknown> | Array<Record<string, unknown>> | null, contextOverrides?: Record<string, unknown> | null }} [opts]
 */
export declare function openPaletteForHost(hostEl: HTMLElement | null, { initialMode, initialQuery, toggle, workspace, contextOverrides }?: {
    initialMode?: 'hybrid' | 'insert';
    initialQuery?: string;
    toggle?: boolean;
    workspace?: Record<string, unknown> | Array<Record<string, unknown>> | null;
    contextOverrides?: Record<string, unknown> | null;
}): any;
export declare function openPaletteForActiveHost(opts?: {}): any;
/**
 * Öppnar klassiska Öppna-väljaren (Ctrl+O) för angiven Concept-värd (eller aktiv Studio-flik).
 * @param {HTMLElement | null} hostEl
 * @param {Record<string, unknown>} [opts]
 */
export declare function openDocumentPickerForHost(hostEl: HTMLElement | null, opts?: Record<string, unknown>): any;
export declare function openDocumentPickerForActiveHost(opts?: {}): any;
