import { escHtml } from '../core/sanitize.mjs';
export { escHtml };
export { configureSuiteBrand, DEFAULT_SUITE_BRAND, getSuiteBrand, normalizeBrandToolKey, registerSuiteBrandTool, resetSuiteBrand, SUITE_BRAND, suiteName, toolFullName, toolShortName, toolTagline } from './brand.mjs';
export { findIdsInRect, normalizeRect, rectsIntersect, renderBulkBarHtml, toggleSelection } from './multiSelect.mjs';
export { openMediaViewer } from './mediaViewer.mjs';
export { computeResizedDimensions, startCornerResize } from './resize.mjs';
export { createSuiteSearchController, matchesSearchFilter } from './searchBar.mjs';
export { applyStudioTheme, contrastRatio, getStudioTheme, getThemePalette, getThemePaletteHexes, LEGACY_THEME_ALIASES, listStudioThemes, normalizeStudioThemeId, parseThemeTone, pickReadableInk, registerStudioTheme, renderThemePickerOptions, resolveColorTone, resolveElementThemeMode, SUITE_THEMES, syncOverlayThemeMode, THEME_PALETTE_SIZE, unregisterStudioTheme } from './themes.mjs';
export declare const SUITE_PALETTE: {
    hex: string;
    label: string;
}[];
export declare const SUITE_SURFACES: {
    id: string;
    label: string;
}[];
export declare function renderSurfaceBackdrop(surfaceId?: string): string;
export declare function renderThemeBackdrop(themeId?: string): string;
export declare function loadViewState(roomId: any, fallback?: {}): any;
export declare function saveViewState(roomId: any, patch: any): void;
export declare function formatTimerMs(ms: any): string;
export declare function renderWatermarkMarkup(wm: any): string;
export declare function formatRelativeTimeSv(ts: any, now?: number): string;
export declare function createHistoryStack(limit?: number): {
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
export declare function bindRemoteBatchUndo(rt: any, history: any, { onBatch, getActorId }?: {
    getActorId?: undefined;
    onBatch?: undefined;
}): any;
export declare function bindHistoryShortcuts(target: any, { onUndo, onRedo, onSave }?: {
    onRedo?: undefined;
    onSave?: undefined;
    onUndo?: undefined;
}): () => void;
export declare function describeSaveState(state: any): {
    label: string;
    title: string;
    busy: boolean;
    dirty: boolean;
};
export { extractFileSlices, extractRoomSlices, listFinderProviders, openMagicFinder, prepareFinderInsertItems, registerFinderProvider, unregisterFinderProvider } from './magicFinder.mjs';
export { BUILTIN_MASTER_COMMANDS, COMMAND_COLLECT_EVENT, clearCustomGlobalCommands, filterSubItems, foldSv, listGlobalCommands, matchMasterCommands, parsePaletteInput, registerGlobalCommand, resolveAvailableCommands, unregisterGlobalCommand } from './commands.mjs';
export { collectCommandContext, consumePendingPaletteIntent, getTopSuiteOverlay, hasOpenSuiteOverlay, isCommandPaletteOpen, isEventInsideSuiteModal, isSuiteModalOpen, listRegisteredCommandHosts, openCommandPalette, openPaletteForActiveHost, openPaletteForHost, registerCommandHost, trackOpenSuiteModal } from './commandPalette.mjs';
