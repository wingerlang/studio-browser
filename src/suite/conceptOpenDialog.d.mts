export type ConceptDocumentAudienceOptions = import('../types/suite.d.mts').ConceptDocumentAudienceOptions;
export type ConceptDocumentListItem = import('../types/suite.d.mts').ConceptDocumentListItem;
export type ConceptDocumentSegment = import('../types/suite.d.mts').ConceptDocumentSegment;
/** Returnerar `true` om klassiska Öppna-väljaren är öppen just nu. */
export declare function isConceptOpenDialogOpen(): boolean;
/**
 * Öppnar klassisk "Öppna tidigare / Växla fil"-modal driven av 1-radslistan (`T-1860`).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{
 *  tool?: string,
 *  initialSegment?: ConceptDocumentSegment,
 *  initialQuery?: string,
 *  activeDocumentId?: string | null,
 *  audienceView?: boolean,
 *  circles?: ConceptDocumentAudienceOptions['circles'],
 *  blockedCircleUuids?: Iterable<string> | null,
 *  themeMode?: 'dark' | 'light',
 *  themeSourceEl?: Node | Element | ShadowRoot | null,
 *  items?: ReadonlyArray<ConceptDocumentListItem | Record<string, unknown>>,
 *  loadDocuments?: ((opts?: Record<string, unknown>) => Promise<ReadonlyArray<Record<string, unknown>>>) | null,
 *  pinnedIds?: ReadonlyArray<string>,
 *  recentOpenedFallbackMap?: Record<string, number>,
 *  onOpenDocument?: ((item: ConceptDocumentListItem) => void | Promise<unknown>) | null,
 *  onCreateNew?: ((tool: string) => void | Promise<unknown>) | null,
 *  onTogglePin?: ((item: ConceptDocumentListItem, nextPinned: boolean) => unknown | Promise<unknown>) | null,
 *  onClose?: (() => void) | null
 * }} [opts]
 */
export declare function openConceptDocumentDialog(mountEl: HTMLElement | ShadowRoot | null, opts?: {
    tool?: string;
    initialSegment?: ConceptDocumentSegment;
    initialQuery?: string;
    activeDocumentId?: string | null;
    audienceView?: boolean;
    circles?: ConceptDocumentAudienceOptions['circles'];
    blockedCircleUuids?: Iterable<string> | null;
    themeMode?: 'dark' | 'light';
    themeSourceEl?: Node | Element | ShadowRoot | null;
    items?: ReadonlyArray<ConceptDocumentListItem | Record<string, unknown>>;
    loadDocuments?: ((opts?: Record<string, unknown>) => Promise<ReadonlyArray<Record<string, unknown>>>) | null;
    pinnedIds?: ReadonlyArray<string>;
    recentOpenedFallbackMap?: Record<string, number>;
    onOpenDocument?: ((item: ConceptDocumentListItem) => void | Promise<unknown>) | null;
    onCreateNew?: ((tool: string) => void | Promise<unknown>) | null;
    onTogglePin?: ((item: ConceptDocumentListItem, nextPinned: boolean) => unknown | Promise<unknown>) | null;
    onClose?: (() => void) | null;
}): {
    close: () => void;
    isClosed: () => boolean;
    list: import("../types/suite.d.mts").MountedConceptDocumentListHandle;
    backdrop: any;
} | null;
/** Öppnar Öppna-väljaren direkt från Concept Hub med bevarad Audience View och tema. */
export declare function openHubDocumentPicker(mountEl: any, ctrl: any, controllerOrOpts: any, themeMode: any): {
    close: () => void;
    isClosed: () => boolean;
    list: import("../types/suite.d.mts").MountedConceptDocumentListHandle;
    backdrop: any;
} | null;
