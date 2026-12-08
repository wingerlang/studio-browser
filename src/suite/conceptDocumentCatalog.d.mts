export type ConceptAudienceCircleRef = import('../types/suite.d.mts').ConceptAudienceCircleRef;
export type ConceptDocumentAudienceOptions = import('../types/suite.d.mts').ConceptDocumentAudienceOptions;
export type ConceptDocumentFilterOptions = import('../types/suite.d.mts').ConceptDocumentFilterOptions;
export type ConceptDocumentHomeKind = import('../types/suite.d.mts').ConceptDocumentHomeKind;
export type ConceptDocumentListItem = import('../types/suite.d.mts').ConceptDocumentListItem;
export type ConceptDocumentSegment = import('../types/suite.d.mts').ConceptDocumentSegment;
export type ConceptDocumentSharingInfo = import('../types/suite.d.mts').ConceptDocumentSharingInfo;
export type ConceptDocumentVisibility = import('../types/suite.d.mts').ConceptDocumentVisibility;
export type SemanticPlaceGroup = import('../types/suite.d.mts').SemanticPlaceGroup;
export type SemanticPlaceKind = import('../types/suite.d.mts').SemanticPlaceKind;
/** @typedef {import('../types/suite.d.mts').ConceptAudienceCircleRef} ConceptAudienceCircleRef */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentAudienceOptions} ConceptDocumentAudienceOptions */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentFilterOptions} ConceptDocumentFilterOptions */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentHomeKind} ConceptDocumentHomeKind */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentListItem} ConceptDocumentListItem */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentSegment} ConceptDocumentSegment */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentSharingInfo} ConceptDocumentSharingInfo */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentVisibility} ConceptDocumentVisibility */
/** @typedef {import('../types/suite.d.mts').SemanticPlaceGroup} SemanticPlaceGroup */
/** @typedef {import('../types/suite.d.mts').SemanticPlaceKind} SemanticPlaceKind */
export declare const CONCEPT_TOOL_META: Readonly<{
    ark: Readonly<{
        id: "ark";
        slug: "ark";
        name: "Ark";
        fullLabel: "Concept | Ark";
        icon: "⊞";
        tone: "ark";
    }>;
    notes: Readonly<{
        id: "notes";
        slug: "notes";
        name: "Notes";
        fullLabel: "Concept | Notes";
        icon: "📝";
        tone: "notes";
    }>;
    deck: Readonly<{
        id: "deck";
        slug: "deck";
        name: "Deck";
        fullLabel: "Concept | Deck";
        icon: "▣";
        tone: "deck";
    }>;
    whiteboard: Readonly<{
        id: "whiteboard";
        slug: "board";
        name: "Board";
        fullLabel: "Concept | Board";
        icon: "◫";
        tone: "board";
    }>;
    mindmap: Readonly<{
        id: "mindmap";
        slug: "mind";
        name: "Mind";
        fullLabel: "Concept | Mind";
        icon: "◈";
        tone: "mind";
    }>;
    pulse: Readonly<{
        id: "pulse";
        slug: "pulse";
        name: "Pulse";
        fullLabel: "Concept | Pulse";
        icon: "◉";
        tone: "pulse";
    }>;
    source: Readonly<{
        id: "source";
        slug: "source";
        name: "Source";
        fullLabel: "Concept | Source";
        icon: "⛁";
        tone: "source";
    }>;
    studio: Readonly<{
        id: "studio";
        slug: "space";
        name: "Space";
        fullLabel: "Concept | Space";
        icon: "◩";
        tone: "space";
    }>;
}>;
/** @type {ReadonlyArray<{ id: ConceptDocumentSegment, label: string }>} */
export declare const CONCEPT_DOCUMENT_SEGMENTS: ReadonlyArray<{
    id: ConceptDocumentSegment;
    label: string;
}>;
export declare function normalizeToolId(rawTool: any): string;
export declare function getConceptToolMeta(rawTool: any): Readonly<{
    id: "ark";
    slug: "ark";
    name: "Ark";
    fullLabel: "Concept | Ark";
    icon: "⊞";
    tone: "ark";
}> | Readonly<{
    id: "notes";
    slug: "notes";
    name: "Notes";
    fullLabel: "Concept | Notes";
    icon: "📝";
    tone: "notes";
}> | Readonly<{
    id: "deck";
    slug: "deck";
    name: "Deck";
    fullLabel: "Concept | Deck";
    icon: "▣";
    tone: "deck";
}> | Readonly<{
    id: "whiteboard";
    slug: "board";
    name: "Board";
    fullLabel: "Concept | Board";
    icon: "◫";
    tone: "board";
}> | Readonly<{
    id: "mindmap";
    slug: "mind";
    name: "Mind";
    fullLabel: "Concept | Mind";
    icon: "◈";
    tone: "mind";
}> | Readonly<{
    id: "pulse";
    slug: "pulse";
    name: "Pulse";
    fullLabel: "Concept | Pulse";
    icon: "◉";
    tone: "pulse";
}> | Readonly<{
    id: "source";
    slug: "source";
    name: "Source";
    fullLabel: "Concept | Source";
    icon: "⛁";
    tone: "source";
}> | Readonly<{
    id: "studio";
    slug: "space";
    name: "Space";
    fullLabel: "Concept | Space";
    icon: "◩";
    tone: "space";
}>;
/** Formaterar relativ tid på svenska. @param {string | number | null | undefined} iso @param {Date | number} [nowInput] */
export declare function formatRelativeSwedishTime(iso: string | number | null | undefined, nowInput?: Date | number): string;
/** @param {Record<string, unknown>} raw @returns {ConceptDocumentListItem} */
export declare function normalizeConceptDocument(raw?: Record<string, unknown>): ConceptDocumentListItem;
/** @param {ConceptDocumentListItem | Record<string, unknown>} doc @returns {ConceptDocumentSharingInfo} */
export declare function describeDocumentSharing(doc: ConceptDocumentListItem | Record<string, unknown>): ConceptDocumentSharingInfo;
/** @param {ConceptDocumentListItem | Record<string, unknown>} doc */
export declare function describeDocumentHome(doc: ConceptDocumentListItem | Record<string, unknown>): {
    kind: import("../types/suite.d.mts").ConceptDocumentHomeKind;
    icon: string;
    label: string;
};
/** Returnerar true om dokumentet hör till användaren (skapat, redigerat, delat eller öppnat). @param {ConceptDocumentListItem | Record<string, unknown>} doc */
export declare function isDocumentMineOrTouched(doc: ConceptDocumentListItem | Record<string, unknown>): boolean;
/**
 * Zero-Leak Audience View-filter: döljer privata, begränsade och konfidentiella cirkel-poster vid skärmdelning.
 * @param {ConceptDocumentListItem | Record<string, unknown> | null | undefined} doc
 * @param {boolean} [audienceView]
 * @param {ConceptDocumentAudienceOptions} [options]
 * @returns {boolean}
 */
export declare function isDocumentVisibleInAudienceView(doc: ConceptDocumentListItem | Record<string, unknown> | null | undefined, audienceView?: boolean, options?: ConceptDocumentAudienceOptions): boolean;
export declare function isIntranetOrOpsDocument(doc: any): boolean;
export declare function isIntranetOrOpsCircle(circle: any): boolean;
/**
 * Filtrerar och rankar Concept-dokument deterministiskt för 1-radslista & in-app Öppna-väljare.
 * @param {ReadonlyArray<ConceptDocumentListItem | Record<string, unknown>>} items
 * @param {ConceptDocumentFilterOptions} [opts]
 * @returns {ConceptDocumentListItem[]}
 */
export declare function queryConceptDocuments(items: ReadonlyArray<ConceptDocumentListItem | Record<string, unknown>>, opts?: ConceptDocumentFilterOptions): ConceptDocumentListItem[];
/** @returns {SemanticPlaceGroup[]} */
export declare function buildSemanticPlaceGroups(circles?: any[], documents?: any[], mediaAssets?: any[], opts?: {}): SemanticPlaceGroup[];
