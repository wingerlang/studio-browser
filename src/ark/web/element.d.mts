import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
export declare class EmergensArk extends ConceptToolElement {
    timelineBar: {
        sync(state?: {
            visible?: boolean;
            totalSteps?: number;
            stepIndex?: number;
            isReplay?: boolean;
            isPlaying?: boolean;
            speed?: number;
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
    _detachMotionGuard: (() => void) | null | undefined;
    _timelineTimer: any;
    _impulseRafId: number | undefined;
    _detachRefPicker: any;
    _detachCellRefPicker: any;
    docBar: any;
    rt: any;
    localTheme: any;
    _demoCache: {
        src: any;
        out: any;
    } | null | undefined;
    me: {
        id: string;
        name: any;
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
    _evalDocRef: any;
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
    sandboxPreviewDoc: any;
    _lastDocSig: string | undefined;
    _applyingLocalOp: boolean | undefined;
    _livePulseTimer: number | undefined;
    toastMsg: any;
    toastAction: any;
    toastTimer: number | undefined;
    _suppressEditorBlurCommit: boolean | undefined;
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
    lastEvalCells: any;
    viewLayers: import("../viewLayers.mjs").ArkViewLayers | undefined;
    _renderedTableBarId: any;
    constructor();
    static get observedAttributes(): string[];
    get server(): any;
    get apiBase(): string;
    get roomId(): string;
    get isAdmin(): boolean;
    get inStudio(): any;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    initLocalDoc(): void;
    connect(): void;
    loadGraphCatalog(): Promise<any>;
    fetchExternalUsages(): Promise<void>;
    docVisualSig(doc: any): string;
    isUndoableOp(op: any): boolean;
    buildInverseOp(prevDoc: any, op: any): any;
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    activeSheet(): any;
    activeCellKey(): string;
    isDemoAnonymized(): any;
    isTimeTraveling(): boolean;
    canMutateDoc(): boolean;
    showTimeTravelReadOnlyToast(): void;
    workingDoc(): any;
    activeNamedRanges(): any[];
    evaluatedWorkbook(): {
        sheets: {};
    } | {
        sheets: {};
    } | null | undefined;
    probDistForCell(sheetId?: null, key?: string): any;
    evaluatedSheet(sheetId?: null): any;
    sendOp(op: any, { recordUndo, skipRender, fromLiveSync }?: {
        fromLiveSync?: boolean | undefined;
        recordUndo?: boolean | undefined;
        skipRender?: boolean | undefined;
    }): boolean;
    undo(): Promise<void>;
    redo(): Promise<void>;
    updateCalcRowPrefs(patch?: {}, { toast }?: {
        toast?: null | undefined;
    }): void;
    toggleCalcRowFilter(): void;
    syncCalcAutoRevealDom(): void;
    showToast(msg: any, action?: null): void;
    emitSourceUpdated(): void;
    isEditingFocusedElement(): boolean;
    _setElHtml(el: any, html: any): void;
    syncFooterStatsDom(): void;
    openChartMediaViewer(opts: any): {
        close: () => void;
        setZoom: () => void;
    } | {
        close: () => void;
        setZoom: (nextZoom: any) => number;
    };
    openSearch(): void;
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
    handleGlobalPointerDown(e: any): void;
    handleShellPointerDown(e: any): void;
    renderWidgetMode(themeId: any): void;
    render(): void;
    bindEvents(): void;
    wireTableAndChartEvents(sheet: any, evalCells: any): void;
}
