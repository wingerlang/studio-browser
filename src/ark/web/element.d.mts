import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
export type EmergensArkHost = import('../../types/ark.d.mts').EmergensArkHost;
/** @typedef {import('../../types/ark.d.mts').EmergensArkHost} EmergensArkHost */
export declare class EmergensArk extends ConceptToolElement {
    timelineBar: {
        sync(state?: {
            visible?: boolean;
            totalSteps?: number;
            stepIndex?: number;
            isReplay?: boolean;
            isPlaying?: boolean;
            speed?: number;
            canEdit?: boolean;
            entry?: {
                by?: string;
                summary?: string;
                at?: number;
            } | null;
        }): void;
        destroy(): void;
    } | null | undefined;
    _liveTicker: {
        refresh: () => void;
        disconnect: () => void;
        tick: () => void;
        getIntervalMs: () => number;
    } | null | undefined;
    _altTapClean: boolean | undefined;
    _detachMotionGuard: (() => void) | null | undefined;
    _timelineTimer: any;
    _impulseRafId: number | undefined;
    _detachRefPicker: any;
    _detachCellRefPicker: any;
    docBar: any;
    rt: any;
    localTheme: any;
    _demoCache: {
        src: import("../../types/ark.d.mts").ArkDoc;
        out: any;
    } | null | undefined;
    me: {
        id: string;
        name: string;
        role: string;
        color: string;
    } | undefined;
    doc: any;
    calcRowPrefs: {
        style: 'muted' | 'accent' | 'cells-only' | 'off';
        filter: 'all' | 'only-formulas' | 'hide-formulas';
        autoReveal: boolean;
        showFormulas: boolean;
    } | undefined;
    saveState: string | undefined;
    themePopOpen: boolean | undefined;
    _evalDocRef: import("../../types/ark.d.mts").ArkDoc | null | undefined;
    _evalCache: {
        sheets: {};
    } | {
        sheets: {};
    } | null | undefined;
    _mcCache: {
        hasProbabilistic: boolean;
        iterations: number;
        inputs: {
            sheetId: string;
            sheetName: string;
            key: string;
            fullId: string;
            spec: any;
            isFormulaSource?: boolean;
            label: string;
        }[];
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
    } | null | undefined;
    _multiverseCache: {
        hasMultiverse: boolean;
        inputs: never[];
        diffKeysBySheet: Record<string, Set<string>>;
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
        worldA: null;
        worldB: null;
    } | {
        hasMultiverse: boolean;
        inputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.d.mts").MultiverseSpec;
        }[];
        diffKeysBySheet: Record<string, Set<string>>;
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
        worldA: {
            sheets: {};
        };
        worldB: {
            sheets: {};
        };
    } | null | undefined;
    sandboxPreviewDoc: any;
    _lastDocSig: string | undefined;
    _applyingLocalOp: boolean | undefined;
    _livePulseTimer: number | undefined;
    toastMsg: string | undefined;
    toastAction: any;
    toastTimer: number | null | undefined;
    _evictTabArmed: boolean | undefined;
    circuitMode: boolean | undefined;
    _lastUnitAnalysis: {
        byCell: {};
        warnings: {
            key: string;
            code: string;
            message: string;
        }[];
        summary: {
            unitCellCount: number;
            warningCount: number;
        };
    } | undefined;
    lastEvalCells: Record<string, import("../../types/ark.d.mts").EvalCellRecord> | undefined;
    viewLayers: import("../viewLayers.mjs").ArkViewLayers | undefined;
    _renderedTableBarId: any;
    constructor();
    static get observedAttributes(): string[];
    get server(): string;
    get apiBase(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    get inStudio(): boolean;
    /** @this {EmergensArkHost} */
    connectedCallback(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    disconnectedCallback(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    attributeChangedCallback(this: EmergensArkHost, name: any, oldVal: any, newVal: any): void;
    /** @this {EmergensArkHost} */
    initLocalDoc(this: EmergensArkHost): void;
    connect(): void;
    loadGraphCatalog(): Promise<any>;
    fetchExternalUsages(): Promise<void>;
    docVisualSig(doc: any): string;
    isUndoableOp(op: any): boolean;
    buildInverseOp(prevDoc: any, op: any): any;
    /** @this {EmergensArkHost} */
    activeThemeId(this: EmergensArkHost): any;
    /** @this {EmergensArkHost} */
    setThemeInstant(this: EmergensArkHost, id: any): void;
    /** @this {EmergensArkHost} */
    activeSheet(this: EmergensArkHost): import("../../types/ark.d.mts").Sheet | null;
    /** @this {EmergensArkHost} */
    activeCellKey(this: EmergensArkHost): string;
    /** @this {EmergensArkHost} */
    isDemoAnonymized(this: EmergensArkHost): boolean;
    /** @this {EmergensArkHost} */
    isTimeTraveling(this: EmergensArkHost): boolean;
    /** @this {EmergensArkHost} */
    canMutateDoc(this: EmergensArkHost): boolean;
    /** @this {EmergensArkHost} */
    showTimeTravelReadOnlyToast(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    workingDoc(this: EmergensArkHost): any;
    /** @this {EmergensArkHost} */
    activeNamedRanges(this: EmergensArkHost): import("../../types/ark.d.mts").NamedRangeSpec[];
    /** @this {EmergensArkHost} */
    evaluatedWorkbook(this: EmergensArkHost): {
        sheets: Record<string, {
            cells?: Record<string, import("../../types/ark.d.mts").EvalCellRecord>;
        }>;
    } | null;
    /** @this {EmergensArkHost} */
    probDistForCell(this: EmergensArkHost, sheetId?: null, key?: string): Record<string, unknown> | null;
    /** @this {EmergensArkHost} */
    multiverseForCell(this: EmergensArkHost, sheetId?: null, key?: string): {} | null;
    /** @this {EmergensArkHost} */
    evaluatedSheet(this: EmergensArkHost, sheetId?: null): any;
    /** @this {EmergensArkHost} */
    sendOp(this: EmergensArkHost, op: any, { recordUndo, skipRender, fromLiveSync }?: {
        fromLiveSync?: boolean | undefined;
        recordUndo?: boolean | undefined;
        skipRender?: boolean | undefined;
    }): boolean;
    /** @this {EmergensArkHost} */
    undo(this: EmergensArkHost): Promise<void>;
    /** @this {EmergensArkHost} */
    redo(this: EmergensArkHost): Promise<void>;
    /** @this {EmergensArkHost} */
    updateCalcRowPrefs(this: EmergensArkHost, patch?: {}, { toast }?: {
        toast?: null | undefined;
    }): void;
    /** @this {EmergensArkHost} */
    toggleCalcRowFilter(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    syncCalcAutoRevealDom(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    showToast(this: EmergensArkHost, msg: any, action?: null): void;
    /** @this {EmergensArkHost} */
    emitSourceUpdated(this: EmergensArkHost): void;
    isEditingFocusedElement(): boolean;
    _setElHtml(el: any, html: any): void;
    /** @this {EmergensArkHost} */
    syncFooterStatsDom(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    setCircuitMode(this: EmergensArkHost, enabled: any): void;
    openChartMediaViewer(opts: any): {
        close: () => void;
        setZoom: () => void;
    } | {
        close: () => void;
        setZoom: (nextZoom: any) => number;
    };
    /** @this {EmergensArkHost} */
    focusCellKey(this: EmergensArkHost, rawKey: any): boolean;
    /** @this {EmergensArkHost} */
    applyCellHashFromLocation(this: EmergensArkHost): boolean;
    /** @this {EmergensArkHost} */
    openSearch(this: EmergensArkHost): void;
    openShortcutsModal(): {
        close: () => void;
        backdrop: any;
        tool: any;
        sections: {
            id: string;
            title: string;
            items: {
                keys: string;
                label: string;
            }[];
        }[];
    } | null;
    /** @this {EmergensArkHost} */
    handleGlobalPointerDown(this: EmergensArkHost, e: any): void;
    /** @this {EmergensArkHost} */
    handleShellPointerDown(this: EmergensArkHost, e: any): void;
    /** @this {EmergensArkHost} */
    renderWidgetMode(this: EmergensArkHost, themeId: any): void;
    /** @this {EmergensArkHost} */
    render(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    bindEvents(this: EmergensArkHost): void;
    /** @this {EmergensArkHost} */
    wireTableAndChartEvents(this: EmergensArkHost, sheet: any, evalCells: any): void;
}
