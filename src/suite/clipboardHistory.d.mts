export declare const CLIPBOARD_STORAGE_KEY = "concept.suite.clipboardHistory.v1";
export declare const CONCEPT_CLIPBOARD_MIME = "application/x-concept-clipboard";
export declare const CLIPBOARD_MAX_ENTRIES = 30;
/** Markerar vilket Concept-verktyg som senast tog emot användarfokus eller pekarklick. */
export declare function markActiveClipboardTool(el: any): void;
/** Rensar aktivt urklippsverktyg när komponenten tas bort ur DOM. */
export declare function clearActiveClipboardTool(el: any): void;
/**
 * Avgör säkert om just detta verktygselement ska hantera ett urklippsevent (`copy` / `paste` / `Ctrl+C`).
 */
export declare function isToolElementActiveForClipboard(el: any, event?: null, { allowEditable }?: {
    allowEditable?: boolean | undefined;
}): boolean;
/**
 * Skriver en urklippspost både till native clipboardEvent (`clipboardData`) och async systemurklipp.
 */
export declare function writeClipboardEntryToNative(entry: any, clipboardEvent?: null): boolean;
/**
 * Tolkar `paste`-eventets `clipboardData` mot Concept MIME, extern bild eller synkad historikpost.
 */
export declare function resolveClipboardEntryForPaste(clipboardData: any, { structuredKinds, storage }?: {
    storage?: null | undefined;
    structuredKinds?: null | undefined;
}): {
    entry: any;
    source: string;
    hasExternalImage: boolean;
    nativeText: string;
};
/** Ger ett tydligt visuellt blixt-kvitto när ett objekt kopierats med t.ex. Ctrl+Klick. */
export declare function flashCopiedElement(el: any): void;
/** Lägger till ett kopierat objekt i Concept-urklippshistoriken (dedupliceras automatiskt). */
export declare function pushClipboardEntry(entry?: {}, opts?: {}): {
    id: any;
    kind: string;
    sourceTool: string;
    sourceTitle: string;
    preview: string;
    plainText: string;
    imageUrl: string;
    payload: any;
    pinned: boolean;
    copiedAt: number;
} | null;
/** Returnerar sparade urklippsposter (fästa först, sedan nyast först). */
export declare function listClipboardEntries(opts?: {}): any[];
export declare function getLatestClipboardEntry(opts?: {}): any;
export declare function togglePinClipboardEntry(id: any, opts?: {}): boolean;
export declare function removeClipboardEntry(id: any, opts?: {}): boolean;
export declare function clearClipboardHistory({ keepPinned }?: {
    keepPinned?: boolean | undefined;
}, opts?: {}): number;
export declare function formatRelativeCopyTime(ts: any, now?: number): string;
/**
 * Öppnar den gemensamma Concept-urklippshistoriken som modal i valfri verktygsskugga eller document.body.
 */
export declare function openClipboardHistoryModal(mountEl: any, { targetTool, onPaste, onToast, storage }?: {
    onPaste?: null | undefined;
    onToast?: null | undefined;
    storage?: null | undefined;
    targetTool?: string | undefined;
}): {
    close: () => void;
    backdrop: any;
} | null;
/**
 * Bygger en ren `canvas-group`-urklippspost av 1+ markerade canvasobjekt utan att röra lagring.
 */
export declare function buildCanvasGroupClipboardEntry(items: any, { sourceTool, sourceTitle, originRect, coordUnit, stageSize }?: {
    coordUnit?: null | undefined;
    originRect?: null | undefined;
    sourceTitle?: string | undefined;
    sourceTool?: string | undefined;
    stageSize?: {
        w: number;
        h: number;
    } | undefined;
}): {
    kind: string;
    sourceTool: any;
    sourceTitle: string;
    preview: any;
    plainText: string;
    imageUrl: string;
    payload: {
        version: number;
        sourceTool: any;
        coordUnit: any;
        stageSize: {
            w: number | null;
            h: number | null;
        };
        originRect: any;
        minX: number;
        minY: number;
        items: {
            dx: number;
            dy: number;
            w: number | null;
            h: number | null;
            kind: string;
            text: string;
            title: string;
            color: string;
            shape: string;
            cardStyle?: string | undefined;
            font?: string | undefined;
            imageUrl: string;
            align: any;
            rotation: number;
            fontSize?: number | undefined;
        }[];
    };
} | null;
/**
 * Bygger och sparar en `canvas-group` i Concept-urklippshistoriken.
 */
export declare function pushCanvasSelection(items: any, meta?: {}, opts?: {}): {
    id: any;
    kind: string;
    sourceTool: string;
    sourceTitle: string;
    preview: string;
    plainText: string;
    imageUrl: string;
    payload: any;
    pinned: boolean;
    copiedAt: number;
} | null;
/**
 * Serialiserar 1+ markerade canvasobjekt till en portabel `canvas-group` och sparar i urklippshistoriken.
 */
export declare function serializeCanvasSelection(items: any, { sourceTool, sourceTitle, originRect, coordUnit, stageSize, ...restOpts }?: {
    coordUnit?: null | undefined;
    originRect?: null | undefined;
    sourceTitle?: string | undefined;
    sourceTool?: string | undefined;
    stageSize?: {
        w: number;
        h: number;
    } | undefined;
}, opts?: undefined): {
    id: any;
    kind: string;
    sourceTool: string;
    sourceTitle: string;
    preview: string;
    plainText: string;
    imageUrl: string;
    payload: any;
    pinned: boolean;
    copiedAt: number;
} | null;
/**
 * Normaliserar en urklippspost (`canvas-group`, `deck-block`, `board-item`, `note-card`, `image` m.fl.)
 * till färdiga objekt för inklistring i målverktyget (`deck` eller `whiteboard`) med bevarad relativ layout.
 */
export declare function normalizePasteGroup(entry: any, { targetTool, anchor, stageSize, stepOffset, pasteCount }?: {
    anchor?: {
        x: number;
        y: number;
    } | undefined;
    pasteCount?: number | undefined;
    stageSize?: {
        w: number;
        h: number;
    } | undefined;
    stepOffset?: number | undefined;
    targetTool?: string | undefined;
}): any;
