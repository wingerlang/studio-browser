export type ConceptDocumentHomeKind = import('../types/suite.d.mts').ConceptDocumentHomeKind;
export type ConceptDocumentListItem = import('../types/suite.d.mts').ConceptDocumentListItem;
export type ConceptDocumentListOptions = import('../types/suite.d.mts').ConceptDocumentListOptions;
export type ConceptDocumentSegment = import('../types/suite.d.mts').ConceptDocumentSegment;
export type MountedConceptDocumentListHandle = import('../types/suite.d.mts').MountedConceptDocumentListHandle;
/** Injicerar kompakt CSS för 1-rads dokumentlista idempotent utan `.innerHTML =`. */
export declare function ensureConceptDocumentListStyles(rootOrDoc: any): boolean;
/**
 * Renderar ren 1-rads dokumentlista i DOM (noll `.innerHTML =`).
 * @param {Document} doc
 * @param {ConceptDocumentListItem[]} items
 * @param {ConceptDocumentListOptions & { selectedIndex?: number }} [opts]
 */
export declare function renderConceptDocumentListDom(doc: Document, items: ConceptDocumentListItem[], opts?: ConceptDocumentListOptions & {
    selectedIndex?: number;
}): any;
/**
 * Monterar en interaktiv 1-rads dokumentlista på valfritt DOM-element / ShadowRoot (0 `.innerHTML =`).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {ConceptDocumentListOptions} [initialOpts]
 * @returns {MountedConceptDocumentListHandle}
 */
export declare function mountConceptDocumentList(mountEl: HTMLElement | ShadowRoot | null, initialOpts?: ConceptDocumentListOptions): MountedConceptDocumentListHandle;
